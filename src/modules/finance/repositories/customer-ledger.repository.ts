import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, MoreThan } from 'typeorm';
import { BaseRepository } from '../../../core/auth/repositories/base.repository';
import { CustomerLedger } from '../entities/customer-ledger.entity';

@Injectable()
export class CustomerLedgerRepository extends BaseRepository<CustomerLedger> {
    constructor(
        @InjectRepository(CustomerLedger)
        private readonly ledgerRepo: Repository<CustomerLedger>,
    ) {
        super(ledgerRepo);
    }

    async findByCustomer(customerId: string): Promise<CustomerLedger | null> {
        return this.ledgerRepo.findOne({
            where: { customerId },
        });
    }

    async findByBooking(bookingId: string): Promise<CustomerLedger | null> {
        return this.ledgerRepo.findOne({
            where: { bookingId },
        });
    }

    async findOutstandingLedgers(): Promise<CustomerLedger[]> {
        return this.ledgerRepo.find({
            where: { pendingAmount: MoreThan(0) },
            order: { updatedAt: 'DESC' },
        });
    }

    async findOverdueLedgers(): Promise<CustomerLedger[]> {
        return this.ledgerRepo.find({
            where: { status: 'OVERDUE' },
            order: { updatedAt: 'DESC' },
        });
    }
}
