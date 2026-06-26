import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '../../../core/auth/repositories/base.repository';
import { Possession } from '../entities/possession.entity';

@Injectable()
export class PossessionRepository extends BaseRepository<Possession> {
    constructor(
        @InjectRepository(Possession)
        private readonly possessionRepo: Repository<Possession>,
    ) {
        super(possessionRepo);
    }

    async findByBooking(bookingId: string): Promise<Possession | null> {
        return this.possessionRepo.findOne({
            where: { bookingId },
        });
    }

    async findByCustomer(customerId: string): Promise<Possession[]> {
        return this.possessionRepo.find({
            where: { customerId },
        });
    }

    private buildSearchQuery(filters: any) {
        const qb = this.getQueryBuilder('possession');

        if (filters.customerId) {
            qb.andWhere('possession.customerId = :customerId', { customerId: filters.customerId });
        }
        if (filters.bookingId) {
            qb.andWhere('possession.bookingId = :bookingId', { bookingId: filters.bookingId });
        }
        if (filters.status) {
            qb.andWhere('possession.status = :status', { status: filters.status });
        }

        return qb;
    }

    async search(filters: any): Promise<Possession[]> {
        const qb = this.buildSearchQuery(filters);
        return qb.getMany();
    }

    async paginate(filters: any): Promise<{ items: Possession[]; total: number }> {
        const qb = this.buildSearchQuery(filters);
        const page = filters.page ?? 1;
        const limit = filters.limit ?? 10;
        const skip = (page - 1) * limit;

        qb.orderBy('possession.createdAt', 'DESC');
        qb.skip(skip).take(limit);

        const [items, total] = await qb.getManyAndCount();
        return { items, total };
    }
}
