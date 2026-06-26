import { Injectable } from '@nestjs/common';
import { DataSource, SelectQueryBuilder } from 'typeorm';
import { BaseRepository } from '../../../core/auth/repositories/base.repository';
import { StockAdjustment } from '../entities/stock-adjustment.entity';

@Injectable()
export class StockAdjustmentRepository extends BaseRepository<StockAdjustment> {
    constructor(private readonly dataSource: DataSource) {
        super(dataSource.getRepository(StockAdjustment));
    }

    /**
     * Finds a stock adjustment by its unique adjustment code.
     */
    async findByAdjustmentCode(adjustmentCode: string): Promise<StockAdjustment | null> {
        return this.repository.findOne({
            where: { adjustmentCode },
            relations: [
                'organization',
                'branch',
                'project',
                'material',
            ],
        });
    }

    /**
     * Builds stock adjustment search QueryBuilder based on filters.
     */
    private createSearchQuery(filters: any): SelectQueryBuilder<StockAdjustment> {
        const qb = this.getQueryBuilder('adjustment')
            .leftJoinAndSelect('adjustment.organization', 'organization')
            .leftJoinAndSelect('adjustment.branch', 'branch')
            .leftJoinAndSelect('adjustment.project', 'project')
            .leftJoinAndSelect('adjustment.material', 'material');

        if (filters.organizationId) {
            qb.andWhere('adjustment.organizationId = :organizationId', { organizationId: filters.organizationId });
        }
        if (filters.branchId) {
            qb.andWhere('adjustment.branchId = :branchId', { branchId: filters.branchId });
        }
        if (filters.projectId) {
            qb.andWhere('adjustment.projectId = :projectId', { projectId: filters.projectId });
        }
        if (filters.warehouseId) {
            qb.andWhere('adjustment.warehouseId = :warehouseId', { warehouseId: filters.warehouseId });
        }
        if (filters.materialId) {
            qb.andWhere('adjustment.materialId = :materialId', { materialId: filters.materialId });
        }
        if (filters.adjustedById) {
            qb.andWhere('adjustment.adjustedById = :adjustedById', { adjustedById: filters.adjustedById });
        }
        if (filters.adjustmentCode) {
            qb.andWhere('adjustment.adjustmentCode ILIKE :adjustmentCode', { adjustmentCode: `%${filters.adjustmentCode}%` });
        }

        if (filters.search) {
            qb.andWhere(
                '(adjustment.adjustmentCode ILIKE :search OR adjustment.reason ILIKE :search OR adjustment.remarks ILIKE :search OR material.materialName ILIKE :search)',
                { search: `%${filters.search}%` }
            );
        }

        return qb;
    }

    /**
     * Executes filters and retrieves matching stock adjustments list.
     */
    async search(filters: any): Promise<StockAdjustment[]> {
        const qb = this.createSearchQuery(filters);

        const sortBy = filters.sortBy ?? 'createdAt';
        const sortOrder = filters.sortOrder ?? 'DESC';
        qb.orderBy(`adjustment.${sortBy}`, sortOrder);

        return qb.getMany();
    }

    /**
     * Paginated search for UI tables.
     */
    async paginate(filters: any): Promise<{ data: StockAdjustment[]; total: number; page: number; limit: number }> {
        const qb = this.createSearchQuery(filters);
        const page = filters.page ?? 1;
        const limit = filters.limit ?? 20;
        const skip = (page - 1) * limit;

        const sortBy = filters.sortBy ?? 'createdAt';
        const sortOrder = filters.sortOrder ?? 'DESC';
        qb.orderBy(`adjustment.${sortBy}`, sortOrder);

        qb.skip(skip).take(limit);

        const [items, total] = await qb.getManyAndCount();
        return {
            data: items,
            total,
            page,
            limit,
        };
    }
}
