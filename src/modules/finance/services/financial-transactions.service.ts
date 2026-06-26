import { Injectable, NotFoundException, BadRequestException, ForbiddenException, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { FinancialTransactionRepository } from '../repositories/financial-transaction.repository';
import { FinanceKeyProvider } from './finance-key.provider';
import { AuditEventRepository } from '../../../core/auth/repositories/audit-event.repository';
import { AuditEvent } from '../../../core/auth/entities/audit-event.entity';
import { AuditEventType } from '../../../core/auth/enums/audit-event-type.enum';
import { CreateFinancialTransactionDto } from '../dto/create-financial-transaction.dto';
import { FinancialSearchDto } from '../dto/financial-search.dto';
import { FinancialTransaction } from '../entities/financial-transaction.entity';
import { TransactionStatus } from '../enums/transaction-status.enum';
import { TransactionType } from '../enums/transaction-type.enum';
import { encrypt, decrypt } from '../utils/crypto.utils';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class FinancialTransactionsService implements OnModuleInit {
    constructor(
        private readonly transactionRepo: FinancialTransactionRepository,
        private readonly keyProvider: FinanceKeyProvider,
        private readonly auditEventRepo: AuditEventRepository,
        private readonly configService: ConfigService,
    ) {}

    async onModuleInit() {
        try {
            await this.transactionRepo.getQueryBuilder('tx').connection.query(
                `CREATE SEQUENCE IF NOT EXISTS finance_transaction_number_seq START WITH 1 INCREMENT BY 1;`
            );
        } catch (err) {
            // Ignore
        }
    }

    private async generateTransactionNumber(): Promise<string> {
        const result = await this.transactionRepo.getQueryBuilder('tx').connection.query(
            `SELECT nextval('finance_transaction_number_seq') as val;`
        );
        const nextVal = parseInt(result[0].val, 10);
        const year = new Date().getFullYear();
        return `FT-${year}-${nextVal.toString().padStart(6, '0')}`;
    }

    async createTransaction(
        dto: CreateFinancialTransactionDto,
        createdByUserId?: string,
        ipAddress?: string,
        userAgent?: string,
    ): Promise<FinancialTransaction> {
        const correlationId = uuidv4();

        // 1. Idempotency Check
        if (dto.idempotencyKey) {
            const existing = await this.transactionRepo.getQueryBuilder('tx')
                .where('tx.idempotencyKey = :idempotencyKey', { idempotencyKey: dto.idempotencyKey })
                .getOne();
            if (existing) {
                return existing;
            }
        }

        const transaction = new FinancialTransaction();
        transaction.bookingId = dto.bookingId;
        transaction.customerId = dto.customerId;
        transaction.transactionType = TransactionType.BOOKING_PAYMENT; // Default or map if needed
        transaction.transactionStatus = TransactionStatus.PENDING;
        transaction.propertyValue = dto.propertyValue;
        transaction.whiteAmount = dto.whiteAmount;
        transaction.cashConversionPercentage = dto.cashConversionPercentage;
        transaction.remarks = dto.remarks;
        transaction.idempotencyKey = dto.idempotencyKey;
        transaction.createdBy = createdByUserId;
        transaction.transactionNumber = await this.generateTransactionNumber();

        // Calculate converted cash amount
        const cashAmt = dto.cashAmount ?? 0;
        transaction.convertedCashAmount = cashAmt * (dto.cashConversionPercentage / 100);

        // Encrypt cash amount
        if (dto.cashAmount !== undefined && dto.cashAmount !== null) {
            const key = this.keyProvider.getKey('finance-key-v1');
            transaction.encryptedCashAmount = encrypt(dto.cashAmount.toString(), key);
            transaction.keyVersion = 'finance-key-v1';
        }

        const saved = await this.transactionRepo.save(transaction);

        // Log append-only audit event
        await this.logEvent(
            createdByUserId,
            'FINANCIAL_TRANSACTION_CREATED',
            saved.id,
            null,
            saved,
            correlationId,
            ipAddress,
            userAgent
        );

        return saved;
    }

    async verifyTransaction(
        id: string,
        userId: string,
        userRoles: string[],
        userType: string,
        ipAddress?: string,
        userAgent?: string,
    ): Promise<FinancialTransaction> {
        const correlationId = uuidv4();
        const transaction = await this.transactionRepo.findById(id);
        if (!transaction) {
            throw new NotFoundException(`Transaction with ID ${id} not found`);
        }

        if (transaction.transactionStatus !== TransactionStatus.PENDING) {
            throw new BadRequestException(`Only PENDING transactions can be verified`);
        }

        // Check if approval is required
        const threshold = this.configService.get<number>('FINANCE_APPROVAL_THRESHOLD', 5000000);
        const requiresApproval = 
            transaction.transactionType === TransactionType.REFUND ||
            transaction.transactionType === TransactionType.ADJUSTMENT ||
            (transaction.transactionType === TransactionType.SALE && transaction.propertyValue > threshold);

        if (requiresApproval) {
            const isAuthorized = 
                userRoles.includes('SUPER_ADMIN') || 
                userRoles.includes('FINANCE_ADMIN') ||
                userRoles.includes('FINANCE_MANAGER') ||
                userType === 'SUPER_ADMIN' ||
                userType === 'FINANCE_ADMIN' ||
                userType === 'FINANCE_MANAGER';

            if (!isAuthorized) {
                throw new ForbiddenException(`Insufficient permissions to approve this transaction`);
            }
        }

        const beforeState = { ...transaction };
        transaction.transactionStatus = TransactionStatus.VERIFIED;
        transaction.approvedBy = userId;
        transaction.approvedAt = new Date();
        transaction.updatedBy = userId;

        const saved = await this.transactionRepo.save(transaction);

        // Log VERIFIED
        await this.logEvent(
            userId,
            'FINANCIAL_TRANSACTION_VERIFIED',
            saved.id,
            beforeState,
            saved,
            correlationId,
            ipAddress,
            userAgent
        );

        // Log APPROVED
        await this.logEvent(
            userId,
            'FINANCIAL_TRANSACTION_APPROVED',
            saved.id,
            beforeState,
            saved,
            correlationId,
            ipAddress,
            userAgent
        );

        return saved;
    }

    async cancelTransaction(
        id: string,
        userId: string,
        ipAddress?: string,
        userAgent?: string,
    ): Promise<FinancialTransaction> {
        const correlationId = uuidv4();
        const transaction = await this.transactionRepo.findById(id);
        if (!transaction) {
            throw new NotFoundException(`Transaction with ID ${id} not found`);
        }

        if (transaction.transactionStatus !== TransactionStatus.PENDING) {
            throw new BadRequestException(`Only PENDING transactions can be cancelled`);
        }

        const beforeState = { ...transaction };
        transaction.transactionStatus = TransactionStatus.CANCELLED;
        transaction.updatedBy = userId;

        const saved = await this.transactionRepo.save(transaction);

        await this.logEvent(
            userId,
            'FINANCIAL_TRANSACTION_CANCELLED',
            saved.id,
            beforeState,
            saved,
            correlationId,
            ipAddress,
            userAgent
        );

        return saved;
    }

    async decryptCashAmount(
        transaction: FinancialTransaction,
        userRoles: string[],
        userType: string,
        viewerId: string,
        ipAddress?: string,
        userAgent?: string,
    ): Promise<void> {
        const isAuthorized = 
            userRoles.includes('SUPER_ADMIN') || 
            userRoles.includes('FINANCE_ADMIN') ||
            userType === 'SUPER_ADMIN' ||
            userType === 'FINANCE_ADMIN';

        if (!isAuthorized) {
            transaction.cashAmount = null;
            return;
        }

        if (transaction.encryptedCashAmount) {
            try {
                const key = this.keyProvider.getKey(transaction.keyVersion);
                const decryptedVal = decrypt(transaction.encryptedCashAmount, key);
                transaction.cashAmount = parseFloat(decryptedVal);

                // Log FINANCIAL_DATA_VIEWED
                await this.logEvent(
                    viewerId,
                    'FINANCIAL_DATA_VIEWED',
                    transaction.id,
                    null,
                    null,
                    uuidv4(),
                    ipAddress,
                    userAgent
                );
            } catch (err) {
                transaction.cashAmount = null;
            }
        } else {
            transaction.cashAmount = null;
        }
    }

    private async logEvent(
        userId: string | undefined,
        action: string,
        entityId: string,
        beforeState: any,
        afterState: any,
        correlationId: string,
        ipAddress?: string,
        userAgent?: string,
    ) {
        try {
            const auditEvent = {
                eventType: AuditEventType.CRM_EVENT, // Use CRM_EVENT as standard custom event
                module: 'FINANCE',
                action,
                entityType: 'FinancialTransaction',
                entityId,
                metadata: {
                    beforeState: beforeState ? this.sanitizeState(beforeState) : null,
                    afterState: afterState ? this.sanitizeState(afterState) : null,
                    timestamp: new Date().toISOString(),
                },
                userId,
                correlationId,
                ipAddress,
                userAgent,
            };
            await this.auditEventRepo.save(auditEvent as any);
        } catch (err) {
            // Absorb errors silently
        }
    }

    private sanitizeState(state: any): any {
        // Strip encrypted or raw cash amounts from audit logs to maintain confidentiality
        const sanitized = { ...state };
        delete sanitized.encryptedCashAmount;
        delete sanitized.cashAmount;
        return sanitized;
    }

    async getTransaction(id: string): Promise<FinancialTransaction | null> {
        return this.transactionRepo.findById(id);
    }

    async paginate(filters: FinancialSearchDto): Promise<{ items: FinancialTransaction[]; total: number }> {
        return this.transactionRepo.paginate(filters);
    }
}
