import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { CustomerLedgerRepository } from '../repositories/customer-ledger.repository';
import { InstallmentRepository } from '../repositories/installment.repository';
import { AuditEventRepository } from '../../../core/auth/repositories/audit-event.repository';
import { AuditEventType } from '../../../core/auth/enums/audit-event-type.enum';
import { CreateLedgerDto } from '../dto/create-ledger.dto';
import { CustomerLedger } from '../entities/customer-ledger.entity';
import { InstallmentStatus } from '../enums/installment-status.enum';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class CustomerLedgersService {
    constructor(
        private readonly ledgerRepo: CustomerLedgerRepository,
        private readonly installmentRepo: InstallmentRepository,
        private readonly auditEventRepo: AuditEventRepository,
    ) {}

    async createLedger(dto: CreateLedgerDto, createdByUserId?: string, ipAddress?: string, userAgent?: string): Promise<CustomerLedger> {
        const correlationId = uuidv4();

        // Validate uniqueness: no ledger exists for customerId or bookingId
        const existingCust = await this.ledgerRepo.findByCustomer(dto.customerId);
        if (existingCust) {
            throw new BadRequestException(`Ledger already exists for customer ${dto.customerId}`);
        }

        const existingBook = await this.ledgerRepo.findByBooking(dto.bookingId);
        if (existingBook) {
            throw new BadRequestException(`Ledger already exists for booking ${dto.bookingId}`);
        }

        const ledger = new CustomerLedger();
        ledger.customerId = dto.customerId;
        ledger.bookingId = dto.bookingId;
        ledger.totalAmount = dto.totalAmount;
        ledger.amountReceived = 0;
        ledger.pendingAmount = dto.totalAmount;
        ledger.status = 'ACTIVE';

        const saved = await this.ledgerRepo.save(ledger);

        // Log append-only audit event
        await this.logEvent(
            createdByUserId,
            'CUSTOMER_LEDGER_CREATED',
            saved.id,
            null,
            saved,
            correlationId,
            ipAddress,
            userAgent
        );

        return saved;
    }

    async recordPayment(
        ledgerId: string,
        amount: number,
        userId?: string,
        ipAddress?: string,
        userAgent?: string,
    ): Promise<CustomerLedger> {
        const correlationId = uuidv4();
        const ledger = await this.ledgerRepo.findById(ledgerId);
        if (!ledger) {
            throw new NotFoundException(`Ledger with ID ${ledgerId} not found`);
        }

        const beforeState = { ...ledger };

        ledger.amountReceived = Number(ledger.amountReceived) + amount;
        ledger.pendingAmount = ledger.totalAmount - ledger.amountReceived;
        ledger.lastPaymentDate = new Date();

        if (ledger.pendingAmount <= 0) {
            ledger.status = 'PAID';
        }

        // Allocate payment to installments sequentially
        let remainingPayment = amount;
        const installments = await this.installmentRepo.findByLedger(ledgerId);

        for (const inst of installments) {
            if (inst.status === InstallmentStatus.PAID || inst.status === InstallmentStatus.WAIVED) {
                continue;
            }
            const needed = inst.amount - inst.paidAmount;
            if (remainingPayment >= needed) {
                remainingPayment -= needed;
                inst.paidAmount = inst.amount;
                inst.status = InstallmentStatus.PAID;
            } else {
                inst.paidAmount += remainingPayment;
                inst.status = InstallmentStatus.PARTIALLY_PAID;
                remainingPayment = 0;
            }
            await this.installmentRepo.save(inst);
            if (remainingPayment <= 0) {
                break;
            }
        }

        const saved = await this.ledgerRepo.save(ledger);

        await this.logEvent(
            userId,
            'LEDGER_PAYMENT_RECORDED',
            saved.id,
            beforeState,
            saved,
            correlationId,
            ipAddress,
            userAgent
        );

        return saved;
    }

    async getLedgerByBooking(bookingId: string): Promise<CustomerLedger | null> {
        return this.ledgerRepo.findByBooking(bookingId);
    }

    async getLedgerByCustomer(customerId: string): Promise<CustomerLedger | null> {
        return this.ledgerRepo.findByCustomer(customerId);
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
                eventType: AuditEventType.CRM_EVENT,
                module: 'FINANCE',
                action,
                entityType: 'CustomerLedger',
                entityId,
                metadata: {
                    beforeState,
                    afterState,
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
}
