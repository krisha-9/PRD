import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { WorkOrder } from '../entities/work-order.entity';
import { WorkOrderRepository } from '../repositories/work-order.repository';
import { WorkOrderItem } from '../entities/work-order-item.entity';
import { WorkOrderItemRepository } from '../repositories/work-order-item.repository';
import { ContractorContract } from '../entities/contractor-contract.entity';
import { ContractRepository } from '../repositories/contract.repository';
import { Vendor } from '../../finance/entities/vendor.entity';
import { VendorRepository } from '../repositories/vendor.repository';
import { ConstructionProjectMilestone } from '../../construction/entities/construction-project-milestone.entity';
import { ConstructionProjectMilestoneRepository } from '../../construction/repositories/construction-project-milestone.repository';
import { ApprovalRule } from '../entities/approval-rule.entity';
import { ApprovalRuleRepository } from '../repositories/approval-rule.repository';
import { ContractorAuditRecord } from '../entities/contractor-audit-record.entity';
import { ContractorAuditRecordRepository } from '../repositories/contractor-audit-record.repository';
import { AuditEventRepository } from '../../../core/auth/repositories/audit-event.repository';
import { ContractorEventPublisher } from './contractor-event.publisher';
import { WorkOrderStatus } from '../../finance/enums/work-order-status.enum';
import { ContractStatus } from '../../finance/enums/contract-status.enum';
import { VendorStatus } from '../../finance/enums/vendor-status.enum';
import { ComplianceStatus } from '../../finance/enums/compliance-status.enum';
import { MilestoneStatus } from '../../construction/enums/milestone-status.enum';
import { CreateWorkOrderDto, CreateWorkOrderItemDto } from '../dto/create-work-order.dto';
import { UpdateWorkOrderDto } from '../dto/update-work-order.dto';
import { WorkOrderSearchDto } from '../dto/work-order-search.dto';
import { UserRole } from '../../../core/auth/entities/user-role.entity';
import { Role } from '../../../core/auth/entities/role.entity';

/**
 * Enterprise Service governing the WorkOrder execution lifecycle,
 * including cost calculations, versioning lineages, milestone integrations,
 * approval resolution, and transactional auditing.
 */
@Injectable()
export class WorkOrdersService {
    constructor(
        private readonly workOrderRepo: WorkOrderRepository,
        private readonly itemRepo: WorkOrderItemRepository,
        private readonly contractRepo: ContractRepository,
        private readonly vendorRepo: VendorRepository,
        private readonly milestoneRepo: ConstructionProjectMilestoneRepository,
        private readonly approvalRuleRepo: ApprovalRuleRepository,
        private readonly auditRecordRepo: ContractorAuditRecordRepository,
        private readonly auditEventRepo: AuditEventRepository,
        private readonly eventPublisher: ContractorEventPublisher,
        private readonly dataSource: DataSource,
    ) {}

    /**
     * Initializes postgres sequence on module boot.
     */
    async onModuleInit() {
        try {
            await this.dataSource.query(
                `CREATE SEQUENCE IF NOT EXISTS work_order_number_seq START WITH 1 INCREMENT BY 1;`
            );
        } catch (err) {
            // Ignore if sequence exists
        }
    }

    /**
     * State machine validation helper.
     */
    private validateStateTransition(current: WorkOrderStatus, target: WorkOrderStatus) {
        const allowed: Record<WorkOrderStatus, WorkOrderStatus[]> = {
            [WorkOrderStatus.DRAFT]: [WorkOrderStatus.APPROVED, WorkOrderStatus.CANCELLED],
            [WorkOrderStatus.APPROVED]: [WorkOrderStatus.IN_PROGRESS, WorkOrderStatus.CANCELLED, WorkOrderStatus.ARCHIVED],
            [WorkOrderStatus.IN_PROGRESS]: [WorkOrderStatus.COMPLETED, WorkOrderStatus.ON_HOLD, WorkOrderStatus.ARCHIVED],
            [WorkOrderStatus.ON_HOLD]: [WorkOrderStatus.IN_PROGRESS, WorkOrderStatus.CANCELLED],
            [WorkOrderStatus.COMPLETED]: [WorkOrderStatus.ARCHIVED],
            [WorkOrderStatus.CANCELLED]: [],
            [WorkOrderStatus.ARCHIVED]: [],
        };
        const transitions = allowed[current] || [];
        if (!transitions.includes(target)) {
            throw new BadRequestException(`Invalid work order status transition from ${current} to ${target}`);
        }
    }

    /**
     * Creates a new draft WorkOrder and its nested BOQ items.
     */
    async createWorkOrder(
        dto: CreateWorkOrderDto,
        userId: string,
        ipAddress?: string,
        userAgent?: string,
    ): Promise<WorkOrder> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();
        const correlationId = uuidv4();

        try {
            // Validate Vendor
            const vendor = await queryRunner.manager.findOne(Vendor, { where: { id: dto.vendorId } });
            if (!vendor) throw new NotFoundException(`Vendor with ID ${dto.vendorId} not found`);

            if (vendor.VendorStatus !== VendorStatus.ACTIVE) {
                throw new BadRequestException(`Vendor is in status ${vendor.VendorStatus}. Must be ACTIVE.`);
            }

            if (
                vendor.ComplianceStatus !== ComplianceStatus.COMPLIANT &&
                vendor.ComplianceStatus !== ComplianceStatus.EXPIRING
            ) {
                throw new BadRequestException(`Vendor compliance status is ${vendor.ComplianceStatus}. Must be COMPLIANT or EXPIRING.`);
            }

            // Validate Contract
            const contract = await queryRunner.manager.findOne(ContractorContract, { where: { id: dto.contractId } });
            if (!contract) throw new NotFoundException(`Contract with ID ${dto.contractId} not found`);

            if (contract.status !== ContractStatus.ACTIVE) {
                throw new BadRequestException(`Contract status is ${contract.status}. Must be ACTIVE to attach work orders.`);
            }

            // Validate Milestone
            const milestone = await queryRunner.manager.findOne(ConstructionProjectMilestone, { where: { id: dto.milestoneId } });
            if (!milestone) throw new NotFoundException(`Milestone with ID ${dto.milestoneId} not found`);

            if (milestone.status === MilestoneStatus.COMPLETED) {
                throw new BadRequestException(`Linked milestone is already COMPLETED.`);
            }

            // Generate Number
            const seqResult = await queryRunner.manager.query(`SELECT nextval('work_order_number_seq') as val;`);
            const seqVal = parseInt(seqResult[0].val, 10);
            const year = new Date().getFullYear();
            const workOrderNumber = `WO-${year}-${seqVal.toString().padStart(6, '0')}`;

            // Calculate cost and map items
            let totalCost = 0;
            const itemsToSave: WorkOrderItem[] = [];

            for (const itemDto of dto.items) {
                const item = new WorkOrderItem();
                item.boqItem = itemDto.boqItem;
                item.quantity = itemDto.quantity;
                item.unitRate = itemDto.unitRate;
                item.totalAmount = parseFloat((itemDto.quantity * itemDto.unitRate).toFixed(2));
                item.completedQuantity = 0;
                item.createdBy = userId;
                totalCost += item.totalAmount;
                itemsToSave.push(item);
            }

            const wo = new WorkOrder();
            wo.workOrderNumber = workOrderNumber;
            wo.workOrderVersion = 1;
            wo.projectId = dto.projectId;
            wo.milestoneId = dto.milestoneId;
            wo.vendorId = dto.vendorId;
            wo.contractId = dto.contractId;
            wo.scope = dto.scope;
            wo.estimatedCost = parseFloat(totalCost.toFixed(2));
            wo.status = WorkOrderStatus.DRAFT;
            wo.createdBy = userId;

            const savedWO = await queryRunner.manager.save(WorkOrder, wo);

            for (const item of itemsToSave) {
                item.workOrderId = savedWO.id;
                await queryRunner.manager.save(WorkOrderItem, item);
            }

            await this.logAuditRecord(
                queryRunner.manager,
                correlationId,
                savedWO.id,
                'WorkOrder',
                'WORK_ORDER_CREATED',
                null,
                savedWO,
                userId,
                ipAddress,
                userAgent
            );

            this.eventPublisher.publish({
                eventId: uuidv4(),
                correlationId,
                entityType: 'WorkOrder',
                entityId: savedWO.id,
                vendorId: savedWO.vendorId,
                contractId: savedWO.contractId,
                projectId: savedWO.projectId,
                workOrderId: savedWO.id,
                userId,
                eventName: 'WorkOrderCreatedEvent',
                metadata: {
                    workOrderNumber: savedWO.workOrderNumber,
                    estimatedCost: savedWO.estimatedCost,
                },
            });

            await queryRunner.commitTransaction();
            return savedWO;
        } catch (err) {
            await queryRunner.rollbackTransaction();
            throw err;
        } finally {
            await queryRunner.release();
        }
    }

    /**
     * Updates/versions a work order transactionally.
     * Spawn Version N+1 for APPROVED/IN_PROGRESS/COMPLETED records.
     */
    async updateWorkOrder(
        id: string,
        dto: UpdateWorkOrderDto,
        userId: string,
        ipAddress?: string,
        userAgent?: string,
    ): Promise<WorkOrder> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();
        const correlationId = uuidv4();

        try {
            const original = await queryRunner.manager.findOne(WorkOrder, { where: { id } });
            if (!original) throw new NotFoundException(`Work Order with ID ${id} not found`);

            const beforeState = JSON.parse(JSON.stringify(original));

            const isLocked = [WorkOrderStatus.APPROVED, WorkOrderStatus.IN_PROGRESS, WorkOrderStatus.COMPLETED].includes(original.status);

            if (isLocked) {
                // SPAWN NEW VERSION
                const nextVersion = original.workOrderVersion + 1;
                const originalNumber = original.workOrderNumber;
                const archivedNumber = `${originalNumber}-V${original.workOrderVersion}`;

                original.status = WorkOrderStatus.ARCHIVED;
                original.workOrderNumber = archivedNumber;
                original.updatedBy = userId;
                await queryRunner.manager.save(WorkOrder, original);

                await this.logAuditRecord(
                    queryRunner.manager,
                    correlationId,
                    original.id,
                    'WorkOrder',
                    'WORK_ORDER_ARCHIVED',
                    beforeState,
                    original,
                    userId,
                    ipAddress,
                    userAgent
                );

                const wo = new WorkOrder();
                wo.workOrderNumber = originalNumber;
                wo.parentWorkOrderId = original.parentWorkOrderId || original.id;
                wo.workOrderVersion = nextVersion;
                wo.projectId = dto.projectId || original.projectId;
                wo.milestoneId = dto.milestoneId || original.milestoneId;
                wo.vendorId = dto.vendorId || original.vendorId;
                wo.contractId = dto.contractId || original.contractId;
                wo.scope = dto.scope || original.scope;
                wo.estimatedCost = original.estimatedCost; // Re-calculated if items change
                wo.status = WorkOrderStatus.DRAFT;
                wo.createdBy = userId;

                const savedNew = await queryRunner.manager.save(WorkOrder, wo);

                // Clone original items to new work order if not supplied
                const originalItems = await queryRunner.manager.find(WorkOrderItem, { where: { workOrderId: original.id } });
                const itemsToCreate = dto.items || originalItems.map((oi) => ({
                    boqItem: oi.boqItem,
                    quantity: oi.quantity,
                    unitRate: oi.unitRate,
                }));

                let newCost = 0;
                for (const itemDto of itemsToCreate) {
                    const item = new WorkOrderItem();
                    item.workOrderId = savedNew.id;
                    item.boqItem = itemDto.boqItem;
                    item.quantity = itemDto.quantity;
                    item.unitRate = itemDto.unitRate;
                    item.totalAmount = parseFloat((itemDto.quantity * itemDto.unitRate).toFixed(2));
                    item.completedQuantity = 0;
                    item.createdBy = userId;
                    newCost += item.totalAmount;
                    await queryRunner.manager.save(WorkOrderItem, item);
                }

                savedNew.estimatedCost = parseFloat(newCost.toFixed(2));
                const finalSaved = await queryRunner.manager.save(WorkOrder, savedNew);

                await this.logAuditRecord(
                    queryRunner.manager,
                    correlationId,
                    finalSaved.id,
                    'WorkOrder',
                    'WORK_ORDER_VERSION_CREATED',
                    null,
                    finalSaved,
                    userId,
                    ipAddress,
                    userAgent
                );

                this.eventPublisher.publish({
                    eventId: uuidv4(),
                    correlationId,
                    entityType: 'WorkOrder',
                    entityId: finalSaved.id,
                    vendorId: finalSaved.vendorId,
                    contractId: finalSaved.contractId,
                    projectId: finalSaved.projectId,
                    workOrderId: finalSaved.id,
                    userId,
                    eventName: 'WorkOrderVersionCreatedEvent',
                    metadata: {
                        workOrderNumber: finalSaved.workOrderNumber,
                        workOrderVersion: finalSaved.workOrderVersion,
                    },
                });

                await queryRunner.commitTransaction();
                return finalSaved;
            } else {
                // IN-PLACE DRAFT UPDATE
                if (dto.projectId) original.projectId = dto.projectId;
                if (dto.vendorId) original.vendorId = dto.vendorId;
                if (dto.contractId) original.contractId = dto.contractId;
                if (dto.milestoneId) original.milestoneId = dto.milestoneId;
                if (dto.scope) original.scope = dto.scope;

                if (dto.items) {
                    // Delete old items
                    await queryRunner.manager.delete(WorkOrderItem, { workOrderId: id });
                    let totalCost = 0;
                    for (const itemDto of dto.items) {
                        const item = new WorkOrderItem();
                        item.workOrderId = id;
                        item.boqItem = itemDto.boqItem;
                        item.quantity = itemDto.quantity;
                        item.unitRate = itemDto.unitRate;
                        item.totalAmount = parseFloat((itemDto.quantity * itemDto.unitRate).toFixed(2));
                        item.completedQuantity = 0;
                        item.createdBy = userId;
                        totalCost += item.totalAmount;
                        await queryRunner.manager.save(WorkOrderItem, item);
                    }
                    original.estimatedCost = parseFloat(totalCost.toFixed(2));
                }

                original.updatedBy = userId;
                const saved = await queryRunner.manager.save(WorkOrder, original);

                await this.logAuditRecord(
                    queryRunner.manager,
                    correlationId,
                    saved.id,
                    'WorkOrder',
                    'WORK_ORDER_UPDATED',
                    beforeState,
                    saved,
                    userId,
                    ipAddress,
                    userAgent
                );

                await queryRunner.commitTransaction();
                return saved;
            }
        } catch (err) {
            await queryRunner.rollbackTransaction();
            throw err;
        } finally {
            await queryRunner.release();
        }
    }

    /**
     * Approves work orders after matching dynamic approval rules.
     */
    async approveWorkOrder(
        workOrderId: string,
        userId: string,
        ipAddress?: string,
        userAgent?: string,
    ): Promise<WorkOrder> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();
        const correlationId = uuidv4();

        try {
            const wo = await queryRunner.manager.findOne(WorkOrder, { where: { id: workOrderId } });
            if (!wo) throw new NotFoundException(`Work Order with ID ${workOrderId} not found`);

            this.validateStateTransition(wo.status, WorkOrderStatus.APPROVED);

            const vendor = await queryRunner.manager.findOne(Vendor, { where: { id: wo.vendorId } });
            const vendorCategory = vendor?.PAN ? 'CIVIL' : 'OTHER';

            const rule = await this.approvalRuleRepo.findMatchingRule(
                wo.estimatedCost,
                undefined,
                vendorCategory,
                undefined,
                false
            );

            if (!rule) {
                throw new BadRequestException(`No approval rule resolved for value ${wo.estimatedCost}`);
            }

            const rolesResult = await queryRunner.manager.createQueryBuilder(UserRole, 'ur')
                .innerJoin(Role, 'role', 'ur.roleId = role.id')
                .select('role.code', 'code')
                .where('ur.userId = :userId', { userId })
                .getRawMany();
            const userRoles = rolesResult.map((r) => r.code);

            if (!userRoles.includes(rule.approverRole) && !userRoles.includes('ADMIN') && !userRoles.includes('SUPER_ADMIN')) {
                throw new BadRequestException(`Approver role mismatch. Required: ${rule.approverRole}`);
            }

            const beforeState = JSON.parse(JSON.stringify(wo));
            wo.status = WorkOrderStatus.APPROVED;
            wo.approvedBy = userId;
            wo.approvedAt = new Date();
            wo.updatedBy = userId;

            const saved = await queryRunner.manager.save(WorkOrder, wo);

            await this.logAuditRecord(
                queryRunner.manager,
                correlationId,
                saved.id,
                'WorkOrder',
                'WORK_ORDER_APPROVED',
                beforeState,
                saved,
                userId,
                ipAddress,
                userAgent
            );

            this.eventPublisher.publish({
                eventId: uuidv4(),
                correlationId,
                entityType: 'WorkOrder',
                entityId: saved.id,
                vendorId: saved.vendorId,
                contractId: saved.contractId,
                projectId: saved.projectId,
                workOrderId: saved.id,
                userId,
                eventName: 'WorkOrderApprovedEvent',
                metadata: {
                    workOrderNumber: saved.workOrderNumber,
                },
            });

            await queryRunner.commitTransaction();
            return saved;
        } catch (err) {
            await queryRunner.rollbackTransaction();
            throw err;
        } finally {
            await queryRunner.release();
        }
    }

    /**
     * Starts execution and triggers Construction Milestone status update.
     */
    async startWorkOrder(
        workOrderId: string,
        userId: string,
        ipAddress?: string,
        userAgent?: string,
    ): Promise<WorkOrder> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();
        const correlationId = uuidv4();

        try {
            const wo = await queryRunner.manager.findOne(WorkOrder, { where: { id: workOrderId } });
            if (!wo) throw new NotFoundException(`Work Order with ID ${workOrderId} not found`);

            this.validateStateTransition(wo.status, WorkOrderStatus.IN_PROGRESS);

            const beforeState = JSON.parse(JSON.stringify(wo));
            wo.status = WorkOrderStatus.IN_PROGRESS;
            wo.updatedBy = userId;

            const saved = await queryRunner.manager.save(WorkOrder, wo);

            // Update linked milestone if PENDING or DELAYED
            const milestone = await queryRunner.manager.findOne(ConstructionProjectMilestone, { where: { id: wo.milestoneId } });
            if (milestone && (milestone.status === MilestoneStatus.PENDING || milestone.status === MilestoneStatus.DELAYED)) {
                milestone.status = MilestoneStatus.IN_PROGRESS;
                await queryRunner.manager.save(ConstructionProjectMilestone, milestone);
            }

            await this.logAuditRecord(
                queryRunner.manager,
                correlationId,
                saved.id,
                'WorkOrder',
                'WORK_ORDER_STARTED',
                beforeState,
                saved,
                userId,
                ipAddress,
                userAgent
            );

            this.eventPublisher.publish({
                eventId: uuidv4(),
                correlationId,
                entityType: 'WorkOrder',
                entityId: saved.id,
                vendorId: saved.vendorId,
                contractId: saved.contractId,
                projectId: saved.projectId,
                workOrderId: saved.id,
                userId,
                eventName: 'WorkOrderStartedEvent',
                metadata: {
                    workOrderNumber: saved.workOrderNumber,
                },
            });

            await queryRunner.commitTransaction();
            return saved;
        } catch (err) {
            await queryRunner.rollbackTransaction();
            throw err;
        } finally {
            await queryRunner.release();
        }
    }

    /**
     * Pauses the WorkOrder execution.
     */
    async holdWorkOrder(
        workOrderId: string,
        userId: string,
        ipAddress?: string,
        userAgent?: string,
    ): Promise<WorkOrder> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();
        const correlationId = uuidv4();

        try {
            const wo = await queryRunner.manager.findOne(WorkOrder, { where: { id: workOrderId } });
            if (!wo) throw new NotFoundException(`Work Order with ID ${workOrderId} not found`);

            this.validateStateTransition(wo.status, WorkOrderStatus.ON_HOLD);

            const beforeState = JSON.parse(JSON.stringify(wo));
            wo.status = WorkOrderStatus.ON_HOLD;
            wo.updatedBy = userId;

            const saved = await queryRunner.manager.save(WorkOrder, wo);

            await this.logAuditRecord(
                queryRunner.manager,
                correlationId,
                saved.id,
                'WorkOrder',
                'WORK_ORDER_ON_HOLD',
                beforeState,
                saved,
                userId,
                ipAddress,
                userAgent
            );

            this.eventPublisher.publish({
                eventId: uuidv4(),
                correlationId,
                entityType: 'WorkOrder',
                entityId: saved.id,
                vendorId: saved.vendorId,
                contractId: saved.contractId,
                projectId: saved.projectId,
                workOrderId: saved.id,
                userId,
                eventName: 'WorkOrderOnHoldEvent',
                metadata: {
                    workOrderNumber: saved.workOrderNumber,
                },
            });

            await queryRunner.commitTransaction();
            return saved;
        } catch (err) {
            await queryRunner.rollbackTransaction();
            throw err;
        } finally {
            await queryRunner.release();
        }
    }

    /**
     * Completes execution of a work order.
     */
    async completeWorkOrder(
        workOrderId: string,
        userId: string,
        ipAddress?: string,
        userAgent?: string,
    ): Promise<WorkOrder> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();
        const correlationId = uuidv4();

        try {
            const wo = await queryRunner.manager.findOne(WorkOrder, { where: { id: workOrderId } });
            if (!wo) throw new NotFoundException(`Work Order with ID ${workOrderId} not found`);

            this.validateStateTransition(wo.status, WorkOrderStatus.COMPLETED);

            // Validation checks
            const contract = await queryRunner.manager.findOne(ContractorContract, { where: { id: wo.contractId } });
            if (!contract || contract.status !== ContractStatus.ACTIVE) {
                throw new BadRequestException('Associated contract must be ACTIVE to complete the work order.');
            }

            const beforeState = JSON.parse(JSON.stringify(wo));
            wo.status = WorkOrderStatus.COMPLETED;
            wo.completedBy = userId;
            wo.completedAt = new Date();
            wo.updatedBy = userId;

            const saved = await queryRunner.manager.save(WorkOrder, wo);

            // Hook Comments for Future:
            // TODO: Automatic milestone progress validation.
            // If all work orders for a milestone are completed, trigger milestone completion calculation.

            await this.logAuditRecord(
                queryRunner.manager,
                correlationId,
                saved.id,
                'WorkOrder',
                'WORK_ORDER_COMPLETED',
                beforeState,
                saved,
                userId,
                ipAddress,
                userAgent
            );

            this.eventPublisher.publish({
                eventId: uuidv4(),
                correlationId,
                entityType: 'WorkOrder',
                entityId: saved.id,
                vendorId: saved.vendorId,
                contractId: saved.contractId,
                projectId: saved.projectId,
                workOrderId: saved.id,
                userId,
                eventName: 'WorkOrderCompletedEvent',
                metadata: {
                    workOrderNumber: saved.workOrderNumber,
                },
            });

            await queryRunner.commitTransaction();
            return saved;
        } catch (err) {
            await queryRunner.rollbackTransaction();
            throw err;
        } finally {
            await queryRunner.release();
        }
    }

    /**
     * Cancels a work order.
     */
    async cancelWorkOrder(
        workOrderId: string,
        userId: string,
        ipAddress?: string,
        userAgent?: string,
    ): Promise<WorkOrder> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();
        const correlationId = uuidv4();

        try {
            const wo = await queryRunner.manager.findOne(WorkOrder, { where: { id: workOrderId } });
            if (!wo) throw new NotFoundException(`Work Order with ID ${workOrderId} not found`);

            this.validateStateTransition(wo.status, WorkOrderStatus.CANCELLED);

            const beforeState = JSON.parse(JSON.stringify(wo));
            wo.status = WorkOrderStatus.CANCELLED;
            wo.updatedBy = userId;

            const saved = await queryRunner.manager.save(WorkOrder, wo);

            await this.logAuditRecord(
                queryRunner.manager,
                correlationId,
                saved.id,
                'WorkOrder',
                'WORK_ORDER_CANCELLED',
                beforeState,
                saved,
                userId,
                ipAddress,
                userAgent
            );

            this.eventPublisher.publish({
                eventId: uuidv4(),
                correlationId,
                entityType: 'WorkOrder',
                entityId: saved.id,
                vendorId: saved.vendorId,
                contractId: saved.contractId,
                projectId: saved.projectId,
                workOrderId: saved.id,
                userId,
                eventName: 'WorkOrderCancelledEvent',
                metadata: {
                    workOrderNumber: saved.workOrderNumber,
                },
            });

            await queryRunner.commitTransaction();
            return saved;
        } catch (err) {
            await queryRunner.rollbackTransaction();
            throw err;
        } finally {
            await queryRunner.release();
        }
    }

    async findWorkOrder(id: string): Promise<WorkOrder> {
        const wo = await this.workOrderRepo.findById(id);
        if (!wo) throw new NotFoundException(`Work Order with ID ${id} not found`);
        return wo;
    }

    async search(filters: WorkOrderSearchDto): Promise<WorkOrder[]> {
        return this.workOrderRepo.search(filters);
    }

    async paginate(filters: WorkOrderSearchDto) {
        return this.workOrderRepo.paginate(filters);
    }

    async findByWorkOrderNumber(workOrderNumber: string): Promise<WorkOrder> {
        const wo = await this.workOrderRepo.findByWorkOrderNumber(workOrderNumber);
        if (!wo) {
            throw new NotFoundException(`Work Order with number ${workOrderNumber} not found`);
        }
        return wo;
    }

    async findByVendor(vendorId: string): Promise<WorkOrder[]> {
        return this.workOrderRepo.findByVendor(vendorId);
    }

    async findByProject(projectId: string): Promise<WorkOrder[]> {
        return this.workOrderRepo.findByProject(projectId);
    }

    async findByContract(contractId: string): Promise<WorkOrder[]> {
        return this.workOrderRepo.getQueryBuilder('wo')
            .andWhere('wo.contractId = :contractId', { contractId })
            .getMany();
    }

    async findByMilestone(milestoneId: string): Promise<WorkOrder[]> {
        return this.workOrderRepo.findByMilestone(milestoneId);
    }

    async deleteWorkOrder(id: string, userId: string): Promise<void> {
        const wo = await this.workOrderRepo.findById(id);
        if (!wo) throw new NotFoundException(`Work Order with ID ${id} not found`);

        if (wo.status !== WorkOrderStatus.DRAFT) {
            throw new BadRequestException('Only draft work orders can be deleted');
        }

        await this.workOrderRepo.softDelete(id);

        const correlationId = uuidv4();
        await this.logAuditRecord(
            this.dataSource.manager,
            correlationId,
            id,
            'WorkOrder',
            'WORK_ORDER_DELETED',
            wo,
            null,
            userId
        );

        this.eventPublisher.publish({
            eventId: uuidv4(),
            correlationId,
            entityType: 'WorkOrder',
            entityId: id,
            vendorId: wo.vendorId,
            workOrderId: id,
            eventName: 'WorkOrderDeletedEvent',
            metadata: {
                workOrderNumber: wo.workOrderNumber,
            },
        });
    }

    /**
     * Internal audit logs append-only helper.
     */
    private async logAuditRecord(
        manager: EntityManager,
        correlationId: string,
        entityId: string,
        entityType: string,
        action: string,
        beforeState: any,
        afterState: any,
        userId: string,
        ipAddress?: string,
        userAgent?: string
    ) {
        const record = new ContractorAuditRecord();
        record.correlationId = correlationId;
        record.entityId = entityId;
        record.entityType = entityType;
        record.workOrderId = entityId;
        record.vendorId = afterState?.vendorId || beforeState?.vendorId || null;
        record.contractId = afterState?.contractId || beforeState?.contractId || null;
        record.projectId = afterState?.projectId || beforeState?.projectId || null;
        record.action = action;
        record.beforeState = beforeState ? JSON.parse(JSON.stringify(beforeState)) : null;
        record.afterState = afterState ? JSON.parse(JSON.stringify(afterState)) : null;
        record.userId = userId;
        record.ipAddress = ipAddress || null;
        record.userAgent = userAgent || null;
        await manager.save(ContractorAuditRecord, record);
    }
}
