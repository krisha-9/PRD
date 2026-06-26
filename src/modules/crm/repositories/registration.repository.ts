import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '../../../core/auth/repositories/base.repository';
import { Registration } from '../entities/registration.entity';

@Injectable()
export class RegistrationRepository extends BaseRepository<Registration> {
    constructor(
        @InjectRepository(Registration)
        private readonly registrationRepo: Repository<Registration>,
    ) {
        super(registrationRepo);
    }

    async findByBooking(bookingId: string): Promise<Registration | null> {
        return this.registrationRepo.findOne({
            where: { bookingId },
        });
    }

    async findByCustomer(customerId: string): Promise<Registration[]> {
        return this.registrationRepo.find({
            where: { customerId },
        });
    }

    private buildSearchQuery(filters: any) {
        const qb = this.getQueryBuilder('registration');

        if (filters.customerId) {
            qb.andWhere('registration.customerId = :customerId', { customerId: filters.customerId });
        }
        if (filters.bookingId) {
            qb.andWhere('registration.bookingId = :bookingId', { bookingId: filters.bookingId });
        }
        if (filters.status) {
            qb.andWhere('registration.status = :status', { status: filters.status });
        }
        if (filters.registrationNumber) {
            qb.andWhere('registration.registrationNumber = :registrationNumber', {
                registrationNumber: filters.registrationNumber,
            });
        }

        return qb;
    }

    async search(filters: any): Promise<Registration[]> {
        const qb = this.buildSearchQuery(filters);
        return qb.getMany();
    }

    async paginate(filters: any): Promise<{ items: Registration[]; total: number }> {
        const qb = this.buildSearchQuery(filters);
        const page = filters.page ?? 1;
        const limit = filters.limit ?? 10;
        const skip = (page - 1) * limit;

        qb.orderBy('registration.createdAt', 'DESC');
        qb.skip(skip).take(limit);

        const [items, total] = await qb.getManyAndCount();
        return { items, total };
    }
}
