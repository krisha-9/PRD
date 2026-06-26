import { Injectable } from '@nestjs/common';
import { DataSource, SelectQueryBuilder } from 'typeorm';
import { BaseRepository } from '../../../core/auth/repositories/base.repository';
import { WarehouseIssue } from '../entities/warehouse-issue.entity';

@Injectable()
export class WarehouseIssueRepository extends BaseRepository<WarehouseIssue> {
    constructor(private readonly dataSource: DataSource) {
        super(dataSource.getRepository(WarehouseIssue));
    }

    /**
     * Finds a warehouse issue by its unique issue code.
     */
    async findByIssueCode(issueCode: string): Promise<WarehouseIssue | null> {
        return this.repository.findOne({
            where: { issueCode },
            relations: [
                'organization',
                'branch',
                'project',
                'workOrder',
                'material',
            ],
        });
    }

    /**
     * Builds warehouse issue search QueryBuilder based on filters.
     */
    private createSearchQuery(filters: any): SelectQueryBuilder<WarehouseIssue> {
        const qb = this.getQueryBuilder('issue')
            .leftJoinAndSelect('issue.organization', 'organization')
            .leftJoinAndSelect('issue.branch', 'branch')
            .leftJoinAndSelect('issue.project', 'project')
            .leftJoinAndSelect('issue.workOrder', 'workOrder')
            .leftJoinAndSelect('issue.material', 'material');

        if (filters.organizationId) {
            qb.andWhere('issue.organizationId = :organizationId', { organizationId: filters.organizationId });
        }
        if (filters.branchId) {
            qb.andWhere('issue.branchId = :branchId', { branchId: filters.branchId });
        }
        if (filters.projectId) {
            qb.andWhere('issue.projectId = :projectId', { projectId: filters.projectId });
        }
        if (filters.workOrderId) {
            qb.andWhere('issue.workOrderId = :workOrderId', { workOrderId: filters.workOrderId });
        }
        if (filters.materialId) {
            qb.andWhere('issue.materialId = :materialId', { materialId: filters.materialId });
        }
        if (filters.warehouseId) {
            qb.andWhere('issue.warehouseId = :warehouseId', { warehouseId: filters.warehouseId });
        }
        if (filters.issuedById) {
            qb.andWhere('issue.issuedById = :issuedById', { issuedById: filters.issuedById });
        }
        if (filters.issueCode) {
            qb.andWhere('issue.issueCode ILIKE :issueCode', { issueCode: `%${filters.issueCode}%` });
        }

        if (filters.search) {
            qb.andWhere(
                '(issue.issueCode ILIKE :search OR issue.remarks ILIKE :search OR material.materialName ILIKE :search)',
                { search: `%${filters.search}%` }
            );
        }

        return qb;
    }

    /**
     * Executes filters and retrieves matching warehouse issues list.
     */
    async search(filters: any): Promise<WarehouseIssue[]> {
        const qb = this.createSearchQuery(filters);

        const sortBy = filters.sortBy ?? 'createdAt';
        const sortOrder = filters.sortOrder ?? 'DESC';
        qb.orderBy(`issue.${sortBy}`, sortOrder);

        return qb.getMany();
    }

    /**
     * Paginated search for UI tables.
     */
    async paginate(filters: any): Promise<{ data: WarehouseIssue[]; total: number; page: number; limit: number }> {
        const qb = this.createSearchQuery(filters);
        const page = filters.page ?? 1;
        const limit = filters.limit ?? 20;
        const skip = (page - 1) * limit;

        const sortBy = filters.sortBy ?? 'createdAt';
        const sortOrder = filters.sortOrder ?? 'DESC';
        qb.orderBy(`issue.${sortBy}`, sortOrder);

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
