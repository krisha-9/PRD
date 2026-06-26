import { Injectable } from '@nestjs/common';
import { DataSource, SelectQueryBuilder } from 'typeorm';
import { BaseRepository } from '../../../core/auth/repositories/base.repository';
import { PropertyAsset } from '../entities/property-asset.entity';

@Injectable()
export class PropertyAssetRepository extends BaseRepository<PropertyAsset> {
    constructor(private readonly dataSource: DataSource) {
        super(dataSource.getRepository(PropertyAsset));
    }

    /**
     * Finds a property asset by its unique asset code.
     */
    async findByAssetCode(assetCode: string): Promise<PropertyAsset | null> {
        return this.repository.findOne({
            where: { assetCode },
            relations: [
                'organization',
                'branch',
                'project',
                'building',
                'floor',
                'room',
                'property',
                'warranties',
                'amcs',
                'insurances',
                'calibrations',
            ],
        });
    }

    /**
     * Finds all assets in a specific building.
     */
    async findAssetsByBuilding(buildingId: string): Promise<PropertyAsset[]> {
        return this.repository.find({
            where: { buildingId },
            relations: ['floor', 'room', 'property'],
            order: { name: 'ASC' },
        });
    }

    /**
     * Builds asset search QueryBuilder based on filters.
     */
    private createSearchQuery(filters: any): SelectQueryBuilder<PropertyAsset> {
        const qb = this.getQueryBuilder('asset')
            .leftJoinAndSelect('asset.organization', 'organization')
            .leftJoinAndSelect('asset.branch', 'branch')
            .leftJoinAndSelect('asset.project', 'project')
            .leftJoinAndSelect('asset.building', 'building')
            .leftJoinAndSelect('asset.floor', 'floor')
            .leftJoinAndSelect('asset.room', 'room')
            .leftJoinAndSelect('asset.property', 'property');

        if (filters.organizationId) {
            qb.andWhere('asset.organizationId = :organizationId', { organizationId: filters.organizationId });
        }
        if (filters.branchId) {
            qb.andWhere('asset.branchId = :branchId', { branchId: filters.branchId });
        }
        if (filters.projectId) {
            qb.andWhere('asset.projectId = :projectId', { projectId: filters.projectId });
        }
        if (filters.buildingId) {
            qb.andWhere('asset.buildingId = :buildingId', { buildingId: filters.buildingId });
        }
        if (filters.floorId) {
            qb.andWhere('asset.floorId = :floorId', { floorId: filters.floorId });
        }
        if (filters.roomId) {
            qb.andWhere('asset.roomId = :roomId', { roomId: filters.roomId });
        }
        if (filters.propertyId) {
            qb.andWhere('asset.propertyId = :propertyId', { propertyId: filters.propertyId });
        }
        if (filters.status) {
            qb.andWhere('asset.status = :status', { status: filters.status });
        }
        if (filters.category) {
            qb.andWhere('asset.category = :category', { category: filters.category });
        }
        if (filters.assetCode) {
            qb.andWhere('asset.assetCode ILIKE :assetCode', { assetCode: `%${filters.assetCode}%` });
        }

        if (filters.search) {
            qb.andWhere(
                '(asset.name ILIKE :search OR asset.assetCode ILIKE :search OR asset.category ILIKE :search OR asset.serialNumber ILIKE :search OR asset.manufacturer ILIKE :search)',
                { search: `%${filters.search}%` }
            );
        }

        return qb;
    }

    /**
     * Executes filters and retrieves matching assets list.
     */
    async search(filters: any): Promise<PropertyAsset[]> {
        const qb = this.createSearchQuery(filters);

        const sortBy = filters.sortBy ?? 'createdAt';
        const sortOrder = filters.sortOrder ?? 'DESC';
        qb.orderBy(`asset.${sortBy}`, sortOrder);

        return qb.getMany();
    }

    /**
     * Paginated search for UI tables.
     */
    async paginate(filters: any): Promise<{ data: PropertyAsset[]; total: number; page: number; limit: number }> {
        const qb = this.createSearchQuery(filters);
        const page = filters.page ?? 1;
        const limit = filters.limit ?? 20;
        const skip = (page - 1) * limit;

        const sortBy = filters.sortBy ?? 'createdAt';
        const sortOrder = filters.sortOrder ?? 'DESC';
        qb.orderBy(`asset.${sortBy}`, sortOrder);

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
