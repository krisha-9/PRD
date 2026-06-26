import { Injectable } from '@nestjs/common';
import { DataSource, SelectQueryBuilder } from 'typeorm';
import { BaseRepository } from '../../../core/auth/repositories/base.repository';
import { MaintenanceRequest } from '../entities/maintenance-request.entity';

@Injectable()
export class MaintenanceRequestRepository extends BaseRepository<MaintenanceRequest> {
    constructor(private readonly dataSource: DataSource) {
        super(dataSource.getRepository(MaintenanceRequest));
    }

    /**
     * Finds a maintenance request by its unique request code.
     */
    async findByRequestCode(requestCode: string): Promise<MaintenanceRequest | null> {
        return this.repository.findOne({
            where: { requestCode },
            relations: [
                'organization',
                'branch',
                'project',
                'property',
                'asset',
                'workOrders',
            ],
        });
    }

    /**
     * Finds all maintenance requests for a specific property.
     */
    async findRequestsByProperty(propertyId: string): Promise<MaintenanceRequest[]> {
        return this.repository.find({
            where: { propertyId },
            relations: ['asset', 'workOrders'],
            order: { createdAt: 'DESC' },
        });
    }

    /**
     * Finds all maintenance requests for a specific asset.
     */
    async findRequestsByAsset(assetId: string): Promise<MaintenanceRequest[]> {
        return this.repository.find({
            where: { assetId },
            relations: ['property', 'workOrders'],
            order: { createdAt: 'DESC' },
        });
    }

    /**
     * Builds request search QueryBuilder based on filters.
     */
    private createSearchQuery(filters: any): SelectQueryBuilder<MaintenanceRequest> {
        const qb = this.getQueryBuilder('request')
            .leftJoinAndSelect('request.organization', 'organization')
            .leftJoinAndSelect('request.branch', 'branch')
            .leftJoinAndSelect('request.project', 'project')
            .leftJoinAndSelect('request.property', 'property')
            .leftJoinAndSelect('request.asset', 'asset')
            .leftJoinAndSelect('request.workOrders', 'workOrders');

        if (filters.organizationId) {
            qb.andWhere('request.organizationId = :organizationId', { organizationId: filters.organizationId });
        }
        if (filters.branchId) {
            qb.andWhere('request.branchId = :branchId', { branchId: filters.branchId });
        }
        if (filters.projectId) {
            qb.andWhere('request.projectId = :projectId', { projectId: filters.projectId });
        }
        if (filters.propertyId) {
            qb.andWhere('request.propertyId = :propertyId', { propertyId: filters.propertyId });
        }
        if (filters.assetId) {
            qb.andWhere('request.assetId = :assetId', { assetId: filters.assetId });
        }
        if (filters.status) {
            qb.andWhere('request.status = :status', { status: filters.status });
        }
        if (filters.type) {
            qb.andWhere('request.type = :type', { type: filters.type });
        }
        if (filters.priority) {
            qb.andWhere('request.priority = :priority', { priority: filters.priority });
        }
        if (filters.reportedById) {
            qb.andWhere('request.reportedById = :reportedById', { reportedById: filters.reportedById });
        }
        if (filters.requestCode) {
            qb.andWhere('request.requestCode ILIKE :requestCode', { requestCode: `%${filters.requestCode}%` });
        }

        if (filters.search) {
            qb.andWhere(
                '(request.title ILIKE :search OR request.description ILIKE :search OR request.requestCode ILIKE :search OR request.priority ILIKE :search)',
                { search: `%${filters.search}%` }
            );
        }

        return qb;
    }

    /**
     * Executes filters and retrieves matching requests list.
     */
    async search(filters: any): Promise<MaintenanceRequest[]> {
        const qb = this.createSearchQuery(filters);

        const sortBy = filters.sortBy ?? 'createdAt';
        const sortOrder = filters.sortOrder ?? 'DESC';
        qb.orderBy(`request.${sortBy}`, sortOrder);

        return qb.getMany();
    }

    /**
     * Paginated search for UI tables.
     */
    async paginate(filters: any): Promise<{ data: MaintenanceRequest[]; total: number; page: number; limit: number }> {
        const qb = this.createSearchQuery(filters);
        const page = filters.page ?? 1;
        const limit = filters.limit ?? 20;
        const skip = (page - 1) * limit;

        const sortBy = filters.sortBy ?? 'createdAt';
        const sortOrder = filters.sortOrder ?? 'DESC';
        qb.orderBy(`request.${sortBy}`, sortOrder);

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
