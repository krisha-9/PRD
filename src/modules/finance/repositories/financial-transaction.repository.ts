import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between } from 'typeorm';
import { BaseRepository } from '../../../core/auth/repositories/base.repository';
import { FinancialTransaction } from '../entities/financial-transaction.entity';
import { TransactionStatus } from '../enums/transaction-status.enum';
import { FinancialSearchDto } from '../dto/financial-search.dto';

@Injectable()
export class FinancialTransactionRepository extends BaseRepository<FinancialTransaction> {
    constructor(
        @InjectRepository(FinancialTransaction)
        private readonly transactionRepo: Repository<FinancialTransaction>,
    ) {
        super(transactionRepo);
    }

    async findByTransactionNumber(transactionNumber: string): Promise<FinancialTransaction | null> {
        return this.transactionRepo.findOne({
            where: { transactionNumber },
        });
    }

    async findByCustomer(customerId: string): Promise<FinancialTransaction[]> {
        return this.transactionRepo.find({
            where: { customerId },
            order: { createdAt: 'DESC' },
        });
    }

    async findByBooking(bookingId: string): Promise<FinancialTransaction[]> {
        return this.transactionRepo.find({
            where: { bookingId },
            order: { createdAt: 'DESC' },
        });
    }

    async findVerifiedTransactions(): Promise<FinancialTransaction[]> {
        return this.transactionRepo.find({
            where: { transactionStatus: TransactionStatus.VERIFIED },
            order: { createdAt: 'DESC' },
        });
    }

    async findRevenueBetweenDates(startDate: Date, endDate: Date): Promise<FinancialTransaction[]> {
        return this.transactionRepo.find({
            where: {
                transactionStatus: TransactionStatus.VERIFIED,
                createdAt: Between(startDate, endDate),
            },
            order: { createdAt: 'ASC' },
        });
    }

    private buildSearchQuery(filters: FinancialSearchDto) {
        const qb = this.getQueryBuilder('tx');

        if (filters.customerId) {
            qb.andWhere('tx.customerId = :customerId', { customerId: filters.customerId });
        }
        if (filters.bookingId) {
            qb.andWhere('tx.bookingId = :bookingId', { bookingId: filters.bookingId });
        }
        if (filters.transactionStatus) {
            qb.andWhere('tx.transactionStatus = :status', { status: filters.transactionStatus });
        }
        if (filters.transactionType) {
            qb.andWhere('tx.transactionType = :type', { type: filters.transactionType });
        }

        return qb;
    }

    async search(filters: FinancialSearchDto): Promise<FinancialTransaction[]> {
        const qb = this.buildSearchQuery(filters);
        return qb.getMany();
    }

    async paginate(filters: FinancialSearchDto): Promise<{ items: FinancialTransaction[]; total: number }> {
        const qb = this.buildSearchQuery(filters);
        const page = filters.page ?? 1;
        const limit = filters.limit ?? 10;
        const skip = (page - 1) * limit;

        qb.orderBy('tx.createdAt', 'DESC');
        qb.skip(skip).take(limit);

        const [items, total] = await qb.getManyAndCount();
        return { items, total };
    }
}
