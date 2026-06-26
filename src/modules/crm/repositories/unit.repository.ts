import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '../../../core/auth/repositories/base.repository';
import { Unit } from '../entities/unit.entity';
import { UnitStatus } from '../enums/unit-status.enum';
import { InventorySearchDto } from '../dto/inventory-search.dto';

@Injectable()
export class UnitRepository extends BaseRepository<Unit> {
    constructor(
        @InjectRepository(Unit)
        private readonly unitRepo: Repository<Unit>,
    ) {
        super(unitRepo);
    }

    async findAvailableUnits(): Promise<Unit[]> {
        return this.unitRepo.find({
            where: { status: UnitStatus.AVAILABLE },
        });
    }

    async findBookedUnits(): Promise<Unit[]> {
        return this.unitRepo.find({
            where: { status: UnitStatus.BOOKED },
        });
    }

    async findReservedUnits(): Promise<Unit[]> {
        return this.unitRepo.find({
            where: { status: UnitStatus.RESERVED },
        });
    }

    async findByProject(projectId: string): Promise<Unit[]> {
        return this.unitRepo.find({
            where: { projectId },
        });
    }

    private buildSearchQuery(filters: InventorySearchDto) {
        const qb = this.getQueryBuilder('unit');

        if (filters.projectId) {
            qb.andWhere('unit.projectId = :projectId', { projectId: filters.projectId });
        }
        if (filters.towerId) {
            qb.andWhere('unit.towerId = :towerId', { towerId: filters.towerId });
        }
        if (filters.floorId) {
            qb.andWhere('unit.floorId = :floorId', { floorId: filters.floorId });
        }
        if (filters.status) {
            qb.andWhere('unit.status = :status', { status: filters.status });
        }
        if (filters.unitNumber) {
            qb.andWhere('unit.unitNumber ILIKE :unitNumber', { unitNumber: `%${filters.unitNumber}%` });
        }

        return qb;
    }

    async search(filters: InventorySearchDto): Promise<Unit[]> {
        const qb = this.buildSearchQuery(filters);
        return qb.getMany();
    }

    async paginate(filters: InventorySearchDto): Promise<{ items: Unit[]; total: number }> {
        const qb = this.buildSearchQuery(filters);
        const page = filters.page ?? 1;
        const limit = filters.limit ?? 10;
        const skip = (page - 1) * limit;

        qb.orderBy('unit.createdAt', 'DESC');
        qb.skip(skip).take(limit);

        const [items, total] = await qb.getManyAndCount();
        return { items, total };
    }
}
