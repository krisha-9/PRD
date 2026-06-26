import { Injectable } from '@nestjs/common';
import { DataSource, SelectQueryBuilder } from 'typeorm';
import { BaseRepository } from '../../../core/auth/repositories/base.repository';
import { MaintenanceWorkOrder } from '../entities/maintenance-work-order.entity';

@Injectable()
export class MaintenanceWorkOrderRepository extends BaseRepository<MaintenanceWorkOrder> {
    constructor(private readonly dataSource: DataSource) {
        super(dataSource.getRepository(MaintenanceWorkOrder));
    }

    /**
     * Finds a maintenance work order by its unique work order code.
     */
    async findByWorkOrderCode(workOrderCode: string): Promise<MaintenanceWorkOrder | null> {
        return this.repository.findOne({
            where: { workOrderCode },
            relations: [
                'organization',
                'branch',
                'project',
                'maintenanceRequest',
                'vendor',
                'logs',
                'materials',
                'materials.material',
            ],
        });
    }

    /**
     * Finds all work orders for a specific maintenance request.
     */
    async findWorkOrdersByRequest(maintenanceRequestId: string): Promise<MaintenanceWorkOrder[]> {
        return this.repository.find({
            where: { maintenanceRequestId },
            relations: ['vendor', 'logs', 'materials'],
            order: { createdAt: 'DESC' },
        });
    }

    /**
     * Finds all work orders assigned to a specific technician/user.
     */
    async findWorkOrdersByAssignee(assignedToId: string): Promise<MaintenanceWorkOrder[]> {
        return this.repository.find({
            where: { assignedToId },
            relations: ['maintenanceRequest', 'vendor'],
            order: { scheduledDate: 'ASC' },
        });
    }

    /**
     * Builds work order search QueryBuilder based on filters.
     */
    private createSearchQuery(filters: any): SelectQueryBuilder<MaintenanceWorkOrder> {
        const qb = this.getQueryBuilder('workOrder')
            .leftJoinAndSelect('workOrder.organization', 'organization')
            .leftJoinAndSelect('workOrder.branch', 'branch')
            .leftJoinAndSelect('workOrder.project', 'project')
            .leftJoinAndSelect('workOrder.maintenanceRequest', 'maintenanceRequest')
            .leftJoinAndSelect('workOrder.vendor', 'vendor')
            .leftJoinAndSelect('workOrder.logs', 'logs')
            .leftJoinAndSelect('workOrder.materials', 'materials')
            .leftJoinAndSelect('materials.material', 'material');

        if (filters.organizationId) {
            qb.andWhere('workOrder.organizationId = :organizationId', { organizationId: filters.organizationId });
        }
        if (filters.branchId) {
            qb.andWhere('workOrder.branchId = :branchId', { branchId: filters.branchId });
        }
        if (filters.projectId) {
            qb.andWhere('workOrder.projectId = :projectId', { projectId: filters.projectId });
        }
        if (filters.maintenanceRequestId) {
            qb.andWhere('workOrder.maintenanceRequestId = :maintenanceRequestId', { maintenanceRequestId: filters.maintenanceRequestId });
        }
        if (filters.vendorId) {
            qb.andWhere('workOrder.vendorId = :vendorId', { vendorId: filters.vendorId });
        }
        if (filters.assignedToId) {
            qb.andWhere('workOrder.assignedToId = :assignedToId', { assignedToId: filters.assignedToId });
        }
        if (filters.status) {
            qb.andWhere('workOrder.status = :status', { status: filters.status });
        }
        if (filters.priority) {
            qb.andWhere('workOrder.priority = :priority', { priority: filters.priority });
        }
        if (filters.workOrderCode) {
            qb.andWhere('workOrder.workOrderCode ILIKE :workOrderCode', { workOrderCode: `%${filters.workOrderCode}%` });
        }

        if (filters.search) {
            qb.andWhere(
                '(workOrder.workOrderCode ILIKE :search OR workOrder.priority ILIKE :search OR workOrder.instructions ILIKE :search OR workOrder.remarks ILIKE :search)',
                { search: `%${filters.search}%` }
            );
        }

        return qb;
    }

    /**
     * Executes filters and retrieves matching work orders list.
     */
    async search(filters: any): Promise<MaintenanceWorkOrder[]> {
        const qb = this.createSearchQuery(filters);

        const sortBy = filters.sortBy ?? 'createdAt';
        const sortOrder = filters.sortOrder ?? 'DESC';
        qb.orderBy(`workOrder.${sortBy}`, sortOrder);

        return qb.getMany();
    }

    /**
     * Paginated search for UI tables.
     */
    async paginate(filters: any): Promise<{ data: MaintenanceWorkOrder[]; total: number; page: number; limit: number }> {
        const qb = this.createSearchQuery(filters);
        const page = filters.page ?? 1;
        const limit = filters.limit ?? 20;
        const skip = (page - 1) * limit;

        const sortBy = filters.sortBy ?? 'createdAt';
        const sortOrder = filters.sortOrder ?? 'DESC';
        qb.orderBy(`workOrder.${sortBy}`, sortOrder);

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
