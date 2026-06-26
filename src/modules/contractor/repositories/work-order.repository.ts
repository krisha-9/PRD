import { Injectable } from '@nestjs/common';
import { DataSource, SelectQueryBuilder } from 'typeorm';
import { BaseRepository } from '../../../core/auth/repositories/base.repository';
import { WorkOrder } from '../entities/work-order.entity';
import { WorkOrderStatus } from '../../finance/enums/work-order-status.enum';
import { WorkOrderSearchDto } from '../dto/work-order-search.dto';

/**
 * Enterprise Repository for the WorkOrder entity.
 * Handles work order tracking, search filters, pagination, and version lineages.
 * 
 * Scalability Strategy:
 * - Read replicas can run search and filter queries.
 * - Redis cache can handle high-frequency work order lookups.
 * - Materialized views can be set up for construction milestone progress analytics.
 */
@Injectable()
export class WorkOrderRepository extends BaseRepository<WorkOrder> {
    constructor(private readonly dataSource: DataSource) {
        super(dataSource.getRepository(WorkOrder));
    }

    /**
     * Finds active work order by number (ignoring soft-deleted rows).
     */
    async findByWorkOrderNumber(workOrderNumber: string): Promise<WorkOrder | null> {
        return this.repository.findOne({
            where: { workOrderNumber },
        });
    }

    /**
     * Returns APPROVED work orders sorted by approval time descending.
     */
    async findApprovedWorkOrders(): Promise<WorkOrder[]> {
        return this.repository.find({
            where: { status: WorkOrderStatus.APPROVED },
            order: { approvedAt: 'DESC' },
        });
    }

    /**
     * Returns IN_PROGRESS work orders.
     */
    async findInProgressWorkOrders(): Promise<WorkOrder[]> {
        return this.repository.find({
            where: { status: WorkOrderStatus.IN_PROGRESS },
        });
    }

    /**
     * Returns COMPLETED work orders.
     */
    async findCompletedWorkOrders(): Promise<WorkOrder[]> {
        return this.repository.find({
            where: { status: WorkOrderStatus.COMPLETED },
        });
    }

    /**
     * Returns work orders assigned to a specific vendor.
     */
    async findByVendor(vendorId: string): Promise<WorkOrder[]> {
        return this.repository.find({
            where: { vendorId },
            order: { createdAt: 'DESC' },
        });
    }

    /**
     * Returns work orders under a specific project.
     */
    async findByProject(projectId: string): Promise<WorkOrder[]> {
        return this.repository.find({
            where: { projectId },
        });
    }

    /**
     * Returns work orders mapped to a construction milestone.
     */
    async findByMilestone(milestoneId: string): Promise<WorkOrder[]> {
        return this.repository.find({
            where: { milestoneId },
        });
    }

    /**
     * Finds the latest version in a work order version tree.
     */
    async findLatestVersion(parentWorkOrderId: string): Promise<WorkOrder | null> {
        return this.repository.createQueryBuilder('wo')
            .where('(wo.parentWorkOrderId = :parentWorkOrderId OR wo.id = :parentWorkOrderId)', { parentWorkOrderId })
            .orderBy('wo.workOrderVersion', 'DESC')
            .getOne();
    }

    /**
     * Builds standard search QueryBuilder.
     */
    private createSearchQuery(filters: WorkOrderSearchDto): SelectQueryBuilder<WorkOrder> {
        const qb = this.getQueryBuilder('wo');

        if (filters.projectId) {
            qb.andWhere('wo.projectId = :projectId', { projectId: filters.projectId });
        }
        if (filters.vendorId) {
            qb.andWhere('wo.vendorId = :vendorId', { vendorId: filters.vendorId });
        }
        if (filters.contractId) {
            qb.andWhere('wo.contractId = :contractId', { contractId: filters.contractId });
        }
        if (filters.milestoneId) {
            qb.andWhere('wo.milestoneId = :milestoneId', { milestoneId: filters.milestoneId });
        }
        if (filters.status) {
            qb.andWhere('wo.status = :status', { status: filters.status });
        }
        if (filters.workOrderNumber) {
            qb.andWhere('wo.workOrderNumber ILIKE :workOrderNumber', { workOrderNumber: `%${filters.workOrderNumber}%` });
        }
        if (filters.createdBy) {
            qb.andWhere('wo.createdBy = :createdBy', { createdBy: filters.createdBy });
        }
        if (filters.approvedBy) {
            qb.andWhere('wo.approvedBy = :approvedBy', { approvedBy: filters.approvedBy });
        }
        if (filters.startDateFrom) {
            qb.andWhere('wo.startDate >= :startDateFrom', { startDateFrom: new Date(filters.startDateFrom) });
        }
        if (filters.startDateTo) {
            qb.andWhere('wo.startDate <= :startDateTo', { startDateTo: new Date(filters.startDateTo) });
        }
        if (filters.endDateFrom) {
            qb.andWhere('wo.endDate >= :endDateFrom', { endDateFrom: new Date(filters.endDateFrom) });
        }
        if (filters.endDateTo) {
            qb.andWhere('wo.endDate <= :endDateTo', { endDateTo: new Date(filters.endDateTo) });
        }
        if (filters.minEstimatedCost !== undefined && filters.minEstimatedCost !== null) {
            qb.andWhere('wo.estimatedCost >= :minCost', { minCost: filters.minEstimatedCost });
        }
        if (filters.maxEstimatedCost !== undefined && filters.maxEstimatedCost !== null) {
            qb.andWhere('wo.estimatedCost <= :maxCost', { maxCost: filters.maxEstimatedCost });
        }

        if (filters.search) {
            qb.andWhere(
                '(wo.workOrderNumber ILIKE :search OR wo.scope ILIKE :search)',
                { search: `%${filters.search}%` }
            );
        }

        return qb;
    }

    /**
     * Executes filters and retrieves matching work order lists.
     */
    async search(filters: WorkOrderSearchDto): Promise<WorkOrder[]> {
        const qb = this.createSearchQuery(filters);

        const sortBy = filters.sortBy ?? 'createdAt';
        const sortOrder = filters.sortOrder ?? 'DESC';
        qb.orderBy(`wo.${sortBy}`, sortOrder);

        return qb.getMany();
    }

    /**
     * Paginated search for UI tables.
     */
    async paginate(filters: WorkOrderSearchDto): Promise<{ data: WorkOrder[]; total: number; page: number; limit: number }> {
        const qb = this.createSearchQuery(filters);
        const page = filters.page ?? 1;
        const limit = filters.limit ?? 20;
        const skip = (page - 1) * limit;

        const sortBy = filters.sortBy ?? 'createdAt';
        const sortOrder = filters.sortOrder ?? 'DESC';
        qb.orderBy(`wo.${sortBy}`, sortOrder);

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
