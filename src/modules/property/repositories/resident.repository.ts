import { Injectable } from '@nestjs/common';
import { DataSource, SelectQueryBuilder } from 'typeorm';
import { BaseRepository } from '../../../core/auth/repositories/base.repository';
import { Resident } from '../entities/resident.entity';
import { ResidentStatus } from '../enums/resident-status.enum';
import { ResidentType } from '../enums/resident-type.enum';
import { ResidentSearchDto } from '../dto/resident-search.dto';

/**
 * Enterprise Repository for the Resident entity.
 * Governs queries relating to property occupants, tenants, and owners.
 * 
 * Scalability Strategy:
 * - Query filters should prioritize organizationId and branchId to leverage partition keys / indexes.
 * - Implement Redis caching for high frequency resident info requests at gate access terminals.
 * - Utilize composite index on (propertyId, status) for occupancy lists optimization.
 */
@Injectable()
export class ResidentRepository extends BaseRepository<Resident> {
    constructor(private readonly dataSource: DataSource) {
        super(dataSource.getRepository(Resident));
    }

    /**
     * Finds active residents.
     */
    async findActiveResidents(): Promise<Resident[]> {
        return this.repository.find({
            where: { status: ResidentStatus.ACTIVE },
            relations: ['property', 'customer'],
            order: { createdAt: 'DESC' },
        });
    }

    /**
     * Finds residents mapped to a specific property.
     */
    async findResidentsByProperty(propertyId: string): Promise<Resident[]> {
        return this.repository.find({
            where: { propertyId },
            relations: ['customer'],
            order: { createdAt: 'DESC' },
        });
    }

    /**
     * Finds residents mapped to a specific customer profile.
     */
    async findResidentsByCustomer(customerId: string): Promise<Resident[]> {
        return this.repository.find({
            where: { customerId },
            relations: ['property'],
        });
    }

    /**
     * Finds residents registered in a specific project.
     */
    async findResidentsByProject(projectId: string): Promise<Resident[]> {
        return this.repository.find({
            where: { projectId },
            relations: ['property', 'customer'],
        });
    }

    /**
     * Builds standard search QueryBuilder.
     */
    private createSearchQuery(filters: ResidentSearchDto): SelectQueryBuilder<Resident> {
        const qb = this.getQueryBuilder('resident')
            .leftJoinAndSelect('resident.organization', 'organization')
            .leftJoinAndSelect('resident.branch', 'branch')
            .leftJoinAndSelect('resident.project', 'project')
            .leftJoinAndSelect('resident.property', 'property')
            .leftJoinAndSelect('resident.customer', 'customer');

        if (filters.organizationId) {
            qb.andWhere('resident.organizationId = :organizationId', { organizationId: filters.organizationId });
        }
        if (filters.branchId) {
            qb.andWhere('resident.branchId = :branchId', { branchId: filters.branchId });
        }
        if (filters.projectId) {
            qb.andWhere('resident.projectId = :projectId', { projectId: filters.projectId });
        }
        if (filters.propertyId) {
            qb.andWhere('resident.propertyId = :propertyId', { propertyId: filters.propertyId });
        }
        if (filters.customerId) {
            qb.andWhere('resident.customerId = :customerId', { customerId: filters.customerId });
        }
        if (filters.status) {
            qb.andWhere('resident.status = :status', { status: filters.status });
        }
        if (filters.residentType) {
            qb.andWhere('resident.residentType = :residentType', { residentType: filters.residentType });
        }

        if (filters.search) {
            qb.andWhere(
                '(customer.firstName ILIKE :search OR customer.lastName ILIKE :search OR customer.email ILIKE :search OR property.propertyCode ILIKE :search)',
                { search: `%${filters.search}%` }
            );
        }

        return qb;
    }

    /**
     * Executes filters and retrieves matching resident list.
     */
    async search(filters: ResidentSearchDto): Promise<Resident[]> {
        const qb = this.createSearchQuery(filters);

        const sortBy = filters.sortBy ?? 'createdAt';
        const sortOrder = filters.sortOrder ?? 'DESC';
        qb.orderBy(`resident.${sortBy}`, sortOrder);

        return qb.getMany();
    }

    /**
     * Paginated search for UI tables.
     */
    async paginate(filters: ResidentSearchDto): Promise<{ data: Resident[]; total: number; page: number; limit: number }> {
        const qb = this.createSearchQuery(filters);
        const page = filters.page ?? 1;
        const limit = filters.limit ?? 20;
        const skip = (page - 1) * limit;

        const sortBy = filters.sortBy ?? 'createdAt';
        const sortOrder = filters.sortOrder ?? 'DESC';
        qb.orderBy(`resident.${sortBy}`, sortOrder);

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
