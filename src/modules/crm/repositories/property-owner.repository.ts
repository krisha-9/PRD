import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '../../../core/auth/repositories/base.repository';
import { PropertyOwner } from '../entities/property-owner.entity';

@Injectable()
export class PropertyOwnerRepository extends BaseRepository<PropertyOwner> {
    constructor(
        @InjectRepository(PropertyOwner)
        private readonly ownerRepo: Repository<PropertyOwner>,
    ) {
        super(ownerRepo);
    }

    async findByBooking(bookingId: string): Promise<PropertyOwner | null> {
        return this.ownerRepo.findOne({
            where: { bookingId },
        });
    }

    async findByUnit(unitId: string): Promise<PropertyOwner | null> {
        return this.ownerRepo.findOne({
            where: { unitId },
        });
    }

    private buildSearchQuery(filters: any) {
        const qb = this.getQueryBuilder('owner');

        if (filters.customerId) {
            qb.andWhere('owner.customerId = :customerId', { customerId: filters.customerId });
        }
        if (filters.bookingId) {
            qb.andWhere('owner.bookingId = :bookingId', { bookingId: filters.bookingId });
        }
        if (filters.unitId) {
            qb.andWhere('owner.unitId = :unitId', { unitId: filters.unitId });
        }
        if (filters.projectId) {
            qb.andWhere('owner.projectId = :projectId', { projectId: filters.projectId });
        }

        return qb;
    }

    async search(filters: any): Promise<PropertyOwner[]> {
        const qb = this.buildSearchQuery(filters);
        return qb.getMany();
    }

    async paginate(filters: any): Promise<{ items: PropertyOwner[]; total: number }> {
        const qb = this.buildSearchQuery(filters);
        const page = filters.page ?? 1;
        const limit = filters.limit ?? 10;
        const skip = (page - 1) * limit;

        qb.orderBy('owner.createdAt', 'DESC');
        qb.skip(skip).take(limit);

        const [items, total] = await qb.getManyAndCount();
        return { items, total };
    }
}
