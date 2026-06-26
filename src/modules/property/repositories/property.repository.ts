import { Injectable } from '@nestjs/common';
import { DataSource, SelectQueryBuilder } from 'typeorm';
import { BaseRepository } from '../../../core/auth/repositories/base.repository';
import { Property } from '../entities/property.entity';
import { PropertyStatus } from '../enums/property-status.enum';
import { PropertySearchDto } from '../dto/property-search.dto';

/**
 * Enterprise Repository for the Property entity.
 * Governs queries relating to residential, commercial, and rental properties post-handover.
 * 
 * Scalability Strategy:
 * - Utilize composite index on (organizationId, branchId, projectId) for tenant isolation.
 * - Implement Redis caching for read-heavy property status check APIs.
 * - Read replicas should handle paginated lookups to prevent primary DB contention.
 */
@Injectable()
export class PropertyRepository extends BaseRepository<Property> {
    constructor(private readonly dataSource: DataSource) {
        super(dataSource.getRepository(Property));
    }

    /**
     * Finds a property by its unique property code.
     */
    async findByPropertyCode(propertyCode: string): Promise<Property | null> {
        return this.repository.findOne({
            where: { propertyCode },
            relations: ['organization', 'branch', 'project', 'unit', 'owner', 'room'],
        });
    }

    /**
     * Finds all properties belonging to a specific owner.
     */
    async findPropertiesByOwner(ownerId: string): Promise<Property[]> {
        return this.repository.find({
            where: { ownerId },
            relations: ['project', 'unit', 'room'],
            order: { createdAt: 'DESC' },
        });
    }

    /**
     * Finds all properties belonging to a specific project.
     */
    async findPropertiesByProject(projectId: string): Promise<Property[]> {
        return this.repository.find({
            where: { projectId },
            relations: ['unit', 'room'],
        });
    }

    /**
     * Finds properties by their current lifecycle status.
     */
    async findPropertiesByStatus(status: PropertyStatus): Promise<Property[]> {
        return this.repository.find({
            where: { status },
            relations: ['project', 'unit'],
        });
    }

    /**
     * Builds standard search QueryBuilder.
     */
    private createSearchQuery(filters: PropertySearchDto): SelectQueryBuilder<Property> {
        const qb = this.getQueryBuilder('property')
            .leftJoinAndSelect('property.organization', 'organization')
            .leftJoinAndSelect('property.branch', 'branch')
            .leftJoinAndSelect('property.project', 'project')
            .leftJoinAndSelect('property.unit', 'unit')
            .leftJoinAndSelect('property.owner', 'owner')
            .leftJoinAndSelect('property.room', 'room');

        if (filters.organizationId) {
            qb.andWhere('property.organizationId = :organizationId', { organizationId: filters.organizationId });
        }
        if (filters.branchId) {
            qb.andWhere('property.branchId = :branchId', { branchId: filters.branchId });
        }
        if (filters.projectId) {
            qb.andWhere('property.projectId = :projectId', { projectId: filters.projectId });
        }
        if (filters.unitId) {
            qb.andWhere('property.unitId = :unitId', { unitId: filters.unitId });
        }
        if (filters.ownerId) {
            qb.andWhere('property.ownerId = :ownerId', { ownerId: filters.ownerId });
        }
        if (filters.roomId) {
            qb.andWhere('property.roomId = :roomId', { roomId: filters.roomId });
        }
        if (filters.status) {
            qb.andWhere('property.status = :status', { status: filters.status });
        }
        if (filters.propertyCode) {
            qb.andWhere('property.propertyCode ILIKE :propertyCode', { propertyCode: `%${filters.propertyCode}%` });
        }
        if (filters.possessionDateFrom) {
            qb.andWhere('property.possessionDate >= :possessionDateFrom', { possessionDateFrom: new Date(filters.possessionDateFrom) });
        }
        if (filters.possessionDateTo) {
            qb.andWhere('property.possessionDate <= :possessionDateTo', { possessionDateTo: new Date(filters.possessionDateTo) });
        }

        if (filters.search) {
            qb.andWhere(
                '(property.propertyCode ILIKE :search OR unit.unitNumber ILIKE :search OR owner.firstName ILIKE :search OR owner.lastName ILIKE :search)',
                { search: `%${filters.search}%` }
            );
        }

        return qb;
    }

    /**
     * Executes filters and retrieves matching property list.
     */
    async search(filters: PropertySearchDto): Promise<Property[]> {
        const qb = this.createSearchQuery(filters);

        const sortBy = filters.sortBy ?? 'createdAt';
        const sortOrder = filters.sortOrder ?? 'DESC';
        qb.orderBy(`property.${sortBy}`, sortOrder);

        return qb.getMany();
    }

    /**
     * Paginated search for UI tables.
     */
    async paginate(filters: PropertySearchDto): Promise<{ data: Property[]; total: number; page: number; limit: number }> {
        const qb = this.createSearchQuery(filters);
        const page = filters.page ?? 1;
        const limit = filters.limit ?? 20;
        const skip = (page - 1) * limit;

        const sortBy = filters.sortBy ?? 'createdAt';
        const sortOrder = filters.sortOrder ?? 'DESC';
        qb.orderBy(`property.${sortBy}`, sortOrder);

        qb.skip(skip).take(limit);

        const [items, total] = await qb.getManyAndCount();
        return {
            data: items,
            total,
            page,
            limit
        };
    }
}
