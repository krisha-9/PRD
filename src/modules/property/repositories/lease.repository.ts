import { Injectable } from '@nestjs/common';
import { DataSource, SelectQueryBuilder } from 'typeorm';
import { BaseRepository } from '../../../core/auth/repositories/base.repository';
import { LeaseAgreement } from '../entities/lease-agreement.entity';
import { LeaseStatus } from '../enums/lease-status.enum';
import { LeaseSearchDto } from '../dto/lease-search.dto';

/**
 * Enterprise Repository for the LeaseAgreement entity.
 * Handles operational rental agreements, renewal timelines, and billing correlations.
 * 
 * Scalability Strategy:
 * - Read replicas can query active leases and contract dates during rent generation batch runs.
 * - Composite indexes on (endDate, status) help speed up daily lease expiration cron processes.
 * - Caching of basic lease information can optimize tenant portal profile load times.
 */
@Injectable()
export class LeaseRepository extends BaseRepository<LeaseAgreement> {
    constructor(private readonly dataSource: DataSource) {
        super(dataSource.getRepository(LeaseAgreement));
    }

    /**
     * Finds a lease agreement by its unique lease number.
     */
    async findByLeaseNumber(leaseNumber: string): Promise<LeaseAgreement | null> {
        return this.repository.findOne({
            where: { leaseNumber },
            relations: ['property', 'resident', 'organization', 'branch', 'project'],
        });
    }

    /**
     * Returns all active leases.
     */
    async findActiveLeases(): Promise<LeaseAgreement[]> {
        return this.repository.find({
            where: { status: LeaseStatus.ACTIVE },
            relations: ['property', 'resident'],
            order: { startDate: 'ASC' },
        });
    }

    /**
     * Returns leases associated with a specific property.
     */
    async findLeasesByProperty(propertyId: string): Promise<LeaseAgreement[]> {
        return this.repository.find({
            where: { propertyId },
            relations: ['resident'],
            order: { startDate: 'DESC' },
        });
    }

    /**
     * Returns leases mapped to a specific tenant resident.
     */
    async findLeasesByResident(residentId: string): Promise<LeaseAgreement[]> {
        return this.repository.find({
            where: { residentId },
            relations: ['property'],
            order: { startDate: 'DESC' },
        });
    }

    /**
     * Builds standard search QueryBuilder.
     */
    private createSearchQuery(filters: LeaseSearchDto): SelectQueryBuilder<LeaseAgreement> {
        const qb = this.getQueryBuilder('lease')
            .leftJoinAndSelect('lease.organization', 'organization')
            .leftJoinAndSelect('lease.branch', 'branch')
            .leftJoinAndSelect('lease.project', 'project')
            .leftJoinAndSelect('lease.property', 'property')
            .leftJoinAndSelect('lease.resident', 'resident')
            .leftJoinAndSelect('resident.customer', 'customer');

        if (filters.organizationId) {
            qb.andWhere('lease.organizationId = :organizationId', { organizationId: filters.organizationId });
        }
        if (filters.branchId) {
            qb.andWhere('lease.branchId = :branchId', { branchId: filters.branchId });
        }
        if (filters.projectId) {
            qb.andWhere('lease.projectId = :projectId', { projectId: filters.projectId });
        }
        if (filters.propertyId) {
            qb.andWhere('lease.propertyId = :propertyId', { propertyId: filters.propertyId });
        }
        if (filters.residentId) {
            qb.andWhere('lease.residentId = :residentId', { residentId: filters.residentId });
        }
        if (filters.status) {
            qb.andWhere('lease.status = :status', { status: filters.status });
        }
        if (filters.leaseNumber) {
            qb.andWhere('lease.leaseNumber ILIKE :leaseNumber', { leaseNumber: `%${filters.leaseNumber}%` });
        }
        if (filters.startDateFrom) {
            qb.andWhere('lease.startDate >= :startDateFrom', { startDateFrom: new Date(filters.startDateFrom) });
        }
        if (filters.startDateTo) {
            qb.andWhere('lease.startDate <= :startDateTo', { startDateTo: new Date(filters.startDateTo) });
        }
        if (filters.endDateFrom) {
            qb.andWhere('lease.endDate >= :endDateFrom', { endDateFrom: new Date(filters.endDateFrom) });
        }
        if (filters.endDateTo) {
            qb.andWhere('lease.endDate <= :endDateTo', { endDateTo: new Date(filters.endDateTo) });
        }

        if (filters.search) {
            qb.andWhere(
                '(lease.leaseNumber ILIKE :search OR property.propertyCode ILIKE :search OR customer.firstName ILIKE :search OR customer.lastName ILIKE :search)',
                { search: `%${filters.search}%` }
            );
        }

        return qb;
    }

    /**
     * Executes filters and retrieves matching lease agreements list.
     */
    async search(filters: LeaseSearchDto): Promise<LeaseAgreement[]> {
        const qb = this.createSearchQuery(filters);

        const sortBy = filters.sortBy ?? 'createdAt';
        const sortOrder = filters.sortOrder ?? 'DESC';
        qb.orderBy(`lease.${sortBy}`, sortOrder);

        return qb.getMany();
    }

    /**
     * Paginated search for UI tables.
     */
    async paginate(filters: LeaseSearchDto): Promise<{ data: LeaseAgreement[]; total: number; page: number; limit: number }> {
        const qb = this.createSearchQuery(filters);
        const page = filters.page ?? 1;
        const limit = filters.limit ?? 20;
        const skip = (page - 1) * limit;

        const sortBy = filters.sortBy ?? 'createdAt';
        const sortOrder = filters.sortOrder ?? 'DESC';
        qb.orderBy(`lease.${sortBy}`, sortOrder);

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
