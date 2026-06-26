import { Injectable, NotFoundException } from '@nestjs/common';
import { InstallmentRepository } from '../repositories/installment.repository';
import { CustomerLedgerRepository } from '../repositories/customer-ledger.repository';
import { AuditEventRepository } from '../../../core/auth/repositories/audit-event.repository';
import { AuditEventType } from '../../../core/auth/enums/audit-event-type.enum';
import { CreateInstallmentDto } from '../dto/create-installment.dto';
import { UpdateInstallmentDto } from '../dto/update-installment.dto';
import { Installment } from '../entities/installment.entity';
import { InstallmentStatus } from '../enums/installment-status.enum';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class InstallmentsService {
    constructor(
        private readonly installmentRepo: InstallmentRepository,
        private readonly ledgerRepo: CustomerLedgerRepository,
        private readonly auditEventRepo: AuditEventRepository,
    ) {}

    async createInstallment(dto: CreateInstallmentDto, userId?: string, ipAddress?: string, userAgent?: string): Promise<Installment> {
        const correlationId = uuidv4();
        const ledger = await this.ledgerRepo.findById(dto.ledgerId);
        if (!ledger) {
            throw new NotFoundException(`Ledger with ID ${dto.ledgerId} not found`);
        }

        const installment = new Installment();
        installment.ledgerId = dto.ledgerId;
        installment.dueDate = new Date(dto.dueDate);
        installment.amount = dto.amount;
        installment.remarks = dto.remarks;
        installment.status = InstallmentStatus.PENDING;
        installment.paidAmount = 0;

        // Determine installment number (e.g. 1st, 2nd, etc.)
        const existing = await this.installmentRepo.findByLedger(dto.ledgerId);
        installment.installmentNumber = `INST-${existing.length + 1}`;

        const saved = await this.installmentRepo.save(installment);

        await this.logEvent(
            userId,
            'INSTALLMENT_CREATED',
            saved.id,
            null,
            saved,
            correlationId,
            ipAddress,
            userAgent
        );

        return saved;
    }

    async updateInstallment(
        id: string,
        dto: UpdateInstallmentDto,
        userId?: string,
        ipAddress?: string,
        userAgent?: string,
    ): Promise<Installment> {
        const correlationId = uuidv4();
        const installment = await this.installmentRepo.findById(id);
        if (!installment) {
            throw new NotFoundException(`Installment with ID ${id} not found`);
        }

        const beforeState = { ...installment };

        if (dto.dueDate) installment.dueDate = new Date(dto.dueDate);
        if (dto.amount !== undefined) installment.amount = dto.amount;
        if (dto.status) installment.status = dto.status;
        if (dto.remarks !== undefined) installment.remarks = dto.remarks;

        const saved = await this.installmentRepo.save(installment);

        await this.logEvent(
            userId,
            'INSTALLMENT_UPDATED',
            saved.id,
            beforeState,
            saved,
            correlationId,
            ipAddress,
            userAgent
        );

        return saved;
    }

    async markInstallmentPaid(
        id: string,
        amount: number,
        userId?: string,
        ipAddress?: string,
        userAgent?: string,
    ): Promise<Installment> {
        const correlationId = uuidv4();
        const installment = await this.installmentRepo.findById(id);
        if (!installment) {
            throw new NotFoundException(`Installment with ID ${id} not found`);
        }

        const beforeState = { ...installment };

        const saved = await this.installmentRepo.markPaid(id, amount);

        await this.logEvent(
            userId,
            'INSTALLMENT_PAID_MARKED',
            saved.id,
            beforeState,
            saved,
            correlationId,
            ipAddress,
            userAgent
        );

        return saved;
    }

    async markOverdueInstallments(ipAddress?: string, userAgent?: string): Promise<void> {
        const overdue = await this.installmentRepo.findOverdueInstallments();

        for (const inst of overdue) {
            const correlationId = uuidv4();
            const beforeState = { ...inst };

            inst.status = InstallmentStatus.OVERDUE;
            const savedInst = await this.installmentRepo.save(inst);

            // Log event
            await this.logEvent(
                'SYSTEM',
                'INSTALLMENT_OVERDUE',
                savedInst.id,
                beforeState,
                savedInst,
                correlationId,
                ipAddress,
                userAgent
            );

            // Update ledger status
            const ledger = await this.ledgerRepo.findById(inst.ledgerId);
            if (ledger && ledger.status !== 'OVERDUE') {
                const beforeLedger = { ...ledger };
                ledger.status = 'OVERDUE';
                const savedLedger = await this.ledgerRepo.save(ledger);

                await this.logEvent(
                    'SYSTEM',
                    'CUSTOMER_LEDGER_OVERDUE',
                    savedLedger.id,
                    beforeLedger,
                    savedLedger,
                    correlationId,
                    ipAddress,
                    userAgent
                );
            }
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
                eventType: AuditEventType.CRM_EVENT,
                module: 'FINANCE',
                action,
                entityType: 'Installment',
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
