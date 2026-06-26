import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, LessThan } from 'typeorm';
import { BaseRepository } from '../../../core/auth/repositories/base.repository';
import { Installment } from '../entities/installment.entity';
import { InstallmentStatus } from '../enums/installment-status.enum';

@Injectable()
export class InstallmentRepository extends BaseRepository<Installment> {
    constructor(
        @InjectRepository(Installment)
        private readonly installmentRepo: Repository<Installment>,
    ) {
        super(installmentRepo);
    }

    async findByLedger(ledgerId: string): Promise<Installment[]> {
        return this.installmentRepo.find({
            where: { ledgerId },
            order: { dueDate: 'ASC' },
        });
    }

    async findPendingInstallments(): Promise<Installment[]> {
        return this.installmentRepo.find({
            where: { status: InstallmentStatus.PENDING },
            order: { dueDate: 'ASC' },
        });
    }

    async findOverdueInstallments(): Promise<Installment[]> {
        const now = new Date();
        return this.installmentRepo.find({
            where: {
                status: InstallmentStatus.PENDING,
                dueDate: LessThan(now),
            },
            order: { dueDate: 'ASC' },
        });
    }

    async markPaid(installmentId: string, paidAmount: number): Promise<Installment> {
        const installment = await this.findById(installmentId);
        if (!installment) {
            throw new Error(`Installment with ID ${installmentId} not found`);
        }

        installment.paidAmount = Number(installment.paidAmount) + paidAmount;
        if (installment.paidAmount >= installment.amount) {
            installment.status = InstallmentStatus.PAID;
        } else if (installment.paidAmount > 0) {
            installment.status = InstallmentStatus.PARTIALLY_PAID;
        }

        return this.save(installment);
    }
}
