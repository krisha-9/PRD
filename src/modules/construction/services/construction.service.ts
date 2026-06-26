import { Injectable, NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { DataSource, EntityManager, In } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { ConstructionProjectMilestoneRepository } from '../repositories/construction-project-milestone.repository';
import { ConstructionProgressLogRepository } from '../repositories/construction-progress-log.repository';
import { ConstructionProgressPhotoRepository } from '../repositories/construction-progress-photo.repository';
import { ConstructionCalendarRepository } from '../repositories/construction-calendar.repository';
import { MaterialConsumptionRepository } from '../repositories/material-consumption.repository';
import { ConstructionEventPublisher } from './construction-event.publisher';
import { AuditEventRepository } from '../../../core/auth/repositories/audit-event.repository';

import { ConstructionProjectMilestone } from '../entities/construction-project-milestone.entity';
import { ConstructionProgressLog } from '../entities/construction-progress-log.entity';
import { ConstructionProgressPhoto } from '../entities/construction-progress-photo.entity';
import { MaterialConsumption } from '../entities/material-consumption.entity';
import { AuditEvent } from '../../../core/auth/entities/audit-event.entity';

import { CreateMilestoneDto } from '../dto/create-milestone.dto';
import { UpdateMilestoneDto } from '../dto/update-milestone.dto';
import { RecordProgressLogDto } from '../dto/record-progress-log.dto';
import { ApproveProgressLogDto } from '../dto/approve-progress-log.dto';
import { RecordConsumptionDto } from '../dto/record-consumption.dto';

import { MilestoneStatus } from '../enums/milestone-status.enum';
import { DependencyType } from '../enums/dependency-type.enum';
import { ProgressApprovalStatus } from '../enums/progress-approval-status.enum';
import { AuditEventType } from '../../../core/auth/enums/audit-event-type.enum';

@Injectable()
export class ConstructionService {
    constructor(
        private readonly milestoneRepo: ConstructionProjectMilestoneRepository,
        private readonly progressLogRepo: ConstructionProgressLogRepository,
        private readonly progressPhotoRepo: ConstructionProgressPhotoRepository,
        private readonly calendarRepo: ConstructionCalendarRepository,
        private readonly consumptionRepo: MaterialConsumptionRepository,
        private readonly auditEventRepo: AuditEventRepository,
        private readonly dataSource: DataSource,
        private readonly eventPublisher: ConstructionEventPublisher,
    ) {}

    private async logAuditEvent(
        manager: EntityManager,
        action: string,
        entityType: string,
        entityId: string,
        projectId: string | null,
        milestoneId: string | null,
        userId?: string,
        correlationId?: string,
        metadata?: any
    ) {
        const auditEvent = new AuditEvent();
        auditEvent.eventType = AuditEventType.CRM_EVENT; // Monolith uses CRM_EVENT/LEGAL_EVENT/etc.
        auditEvent.module = 'CONSTRUCTION';
        auditEvent.action = action;
        auditEvent.entityType = entityType;
        auditEvent.entityId = entityId;
        auditEvent.userId = userId;
        auditEvent.correlationId = correlationId || uuidv4();
        auditEvent.metadata = {
            projectId,
            milestoneId,
            ...metadata,
            timestamp: new Date().toISOString(),
        };
        await manager.save(AuditEvent, auditEvent);
    }

    async createMilestone(dto: CreateMilestoneDto, userId?: string, correlationId?: string): Promise<ConstructionProjectMilestone> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();
        const corrId = correlationId || uuidv4();

        try {
            let level = 0;
            if (dto.parentMilestoneId) {
                const parent = await queryRunner.manager.findOne(ConstructionProjectMilestone, { where: { id: dto.parentMilestoneId } });
                if (!parent) {
                    throw new NotFoundException(`Parent milestone with ID ${dto.parentMilestoneId} not found`);
                }
                level = parent.level + 1;
            }

            if (dto.predecessorMilestoneId) {
                const pred = await queryRunner.manager.findOne(ConstructionProjectMilestone, { where: { id: dto.predecessorMilestoneId } });
                if (!pred) {
                    throw new NotFoundException(`Predecessor milestone with ID ${dto.predecessorMilestoneId} not found`);
                }
            }

            const milestone = new ConstructionProjectMilestone();
            milestone.projectId = dto.projectId;
            milestone.parentMilestoneId = dto.parentMilestoneId || null;
            milestone.predecessorMilestoneId = dto.predecessorMilestoneId || null;
            milestone.dependencyType = dto.dependencyType || null;
            milestone.milestoneName = dto.milestoneName;
            milestone.description = dto.description || null;
            milestone.sortOrder = dto.sortOrder || 0;
            milestone.level = level;
            milestone.startDate = new Date(dto.startDate);
            milestone.endDate = new Date(dto.endDate);
            milestone.progressWeight = dto.progressWeight ?? 1.0;
            milestone.costEstimation = dto.costEstimation ?? 0;
            milestone.status = MilestoneStatus.PENDING;
            milestone.plannedCompletionPercentage = 0;
            milestone.actualCompletionPercentage = 0;
            milestone.createdBy = userId;

            const saved = await queryRunner.manager.save(ConstructionProjectMilestone, milestone);

            await this.logAuditEvent(queryRunner.manager, 'MILESTONE_CREATED', 'Milestone', saved.id, saved.projectId, saved.id, userId, corrId);

            this.eventPublisher.publish({
                eventId: uuidv4(),
                correlationId: corrId,
                entityType: 'Milestone',
                entityId: saved.id,
                projectId: saved.projectId,
                milestoneId: saved.id,
                userId,
                eventName: 'MilestoneCreatedEvent',
                metadata: {
                    milestoneName: saved.milestoneName,
                    level: saved.level,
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

    async updateMilestone(id: string, dto: UpdateMilestoneDto, userId?: string, correlationId?: string): Promise<ConstructionProjectMilestone> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();
        const corrId = correlationId || uuidv4();

        try {
            const milestone = await queryRunner.manager.findOne(ConstructionProjectMilestone, { where: { id } });
            if (!milestone) {
                throw new NotFoundException(`Milestone with ID ${id} not found`);
            }

            if (dto.parentMilestoneId !== undefined) {
                if (dto.parentMilestoneId === id) {
                    throw new BadRequestException('A milestone cannot be its own parent');
                }
                if (dto.parentMilestoneId) {
                    const parent = await queryRunner.manager.findOne(ConstructionProjectMilestone, { where: { id: dto.parentMilestoneId } });
                    if (!parent) {
                        throw new NotFoundException(`Parent milestone with ID ${dto.parentMilestoneId} not found`);
                    }
                    milestone.parentMilestoneId = dto.parentMilestoneId;
                    milestone.level = parent.level + 1;
                } else {
                    milestone.parentMilestoneId = null;
                    milestone.level = 0;
                }
            }

            if (dto.predecessorMilestoneId !== undefined) {
                if (dto.predecessorMilestoneId === id) {
                    throw new BadRequestException('A milestone cannot depend on itself');
                }
                if (dto.predecessorMilestoneId) {
                    const pred = await queryRunner.manager.findOne(ConstructionProjectMilestone, { where: { id: dto.predecessorMilestoneId } });
                    if (!pred) {
                        throw new NotFoundException(`Predecessor milestone with ID ${dto.predecessorMilestoneId} not found`);
                    }
                    // Cycle Check
                    const hasCycle = await this.checkCycle(id, dto.predecessorMilestoneId, queryRunner.manager);
                    if (hasCycle) {
                        throw new BadRequestException('Predecessor dependency introduces a dependency cycle');
                    }
                    milestone.predecessorMilestoneId = dto.predecessorMilestoneId;
                    milestone.dependencyType = dto.dependencyType || DependencyType.FINISH_TO_START;
                } else {
                    milestone.predecessorMilestoneId = null;
                    milestone.dependencyType = null;
                }
            }

            if (dto.milestoneName !== undefined) milestone.milestoneName = dto.milestoneName;
            if (dto.description !== undefined) milestone.description = dto.description;
            if (dto.sortOrder !== undefined) milestone.sortOrder = dto.sortOrder;
            if (dto.startDate !== undefined) milestone.startDate = new Date(dto.startDate);
            if (dto.endDate !== undefined) milestone.endDate = new Date(dto.endDate);
            if (dto.progressWeight !== undefined) milestone.progressWeight = dto.progressWeight;
            if (dto.costEstimation !== undefined) milestone.costEstimation = dto.costEstimation;
            milestone.updatedBy = userId;

            const saved = await queryRunner.manager.save(ConstructionProjectMilestone, milestone);

            // Cascade progress aggregation up the tree
            if (saved.parentMilestoneId) {
                await this.recalculateProgress(saved.parentMilestoneId, queryRunner.manager);
            }

            await this.logAuditEvent(queryRunner.manager, 'MILESTONE_UPDATED', 'Milestone', saved.id, saved.projectId, saved.id, userId, corrId);

            this.eventPublisher.publish({
                eventId: uuidv4(),
                correlationId: corrId,
                entityType: 'Milestone',
                entityId: saved.id,
                projectId: saved.projectId,
                milestoneId: saved.id,
                userId,
                eventName: 'MilestoneUpdatedEvent',
                metadata: {
                    milestoneName: saved.milestoneName,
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

    private async checkCycle(milestoneId: string, predecessorId: string, manager: EntityManager): Promise<boolean> {
        const visited = new Set<string>();
        let currentId: string | null = predecessorId;

        while (currentId) {
            if (currentId === milestoneId) {
                return true; // Cycle detected
            }
            if (visited.has(currentId)) {
                return false; // Prevent infinite loop in case of separate cycles
            }
            visited.add(currentId);

            const m = await manager.findOne(ConstructionProjectMilestone, { where: { id: currentId } });
            currentId = m?.predecessorMilestoneId || null;
        }
        return false;
    }

    private async recalculateProgress(milestoneId: string, manager: EntityManager): Promise<void> {
        const milestone = await manager.findOne(ConstructionProjectMilestone, { where: { id: milestoneId } });
        if (!milestone) return;

        const children = await manager.find(ConstructionProjectMilestone, { where: { parentMilestoneId: milestoneId } });
        if (children.length > 0) {
            let totalWeight = 0;
            let weightedProgressSum = 0;

            for (const child of children) {
                const weight = child.progressWeight || 1.0;
                totalWeight += weight;
                weightedProgressSum += (child.actualCompletionPercentage * weight);
            }

            const aggregatedProgress = totalWeight > 0 ? parseFloat((weightedProgressSum / totalWeight).toFixed(2)) : 0;
            milestone.actualCompletionPercentage = aggregatedProgress;

            // If actual percentage hits 100, check completion rules
            if (aggregatedProgress >= 100) {
                const canComplete = await this.evaluateCompletionRules(milestone, manager);
                if (canComplete) {
                    milestone.status = MilestoneStatus.COMPLETED;
                    milestone.actualCompletionDate = new Date();
                } else {
                    milestone.status = MilestoneStatus.IN_PROGRESS;
                }
            } else if (aggregatedProgress > 0) {
                milestone.status = MilestoneStatus.IN_PROGRESS;
            } else {
                milestone.status = MilestoneStatus.PENDING;
            }

            await manager.save(ConstructionProjectMilestone, milestone);

            // Recurse up
            if (milestone.parentMilestoneId) {
                await this.recalculateProgress(milestone.parentMilestoneId, manager);
            }
        }
    }

    private async evaluateCompletionRules(milestone: ConstructionProjectMilestone, manager: EntityManager): Promise<boolean> {
        // Rule 1: 100% progress
        if (milestone.actualCompletionPercentage < 100) {
            return false;
        }

        // Rule 2: all child milestones completed
        const children = await manager.find(ConstructionProjectMilestone, { where: { parentMilestoneId: milestone.id } });
        for (const child of children) {
            if (child.status !== MilestoneStatus.COMPLETED) {
                return false;
            }
        }

        // Rule 3: predecessor dependencies satisfied
        if (milestone.predecessorMilestoneId) {
            const pred = await manager.findOne(ConstructionProjectMilestone, { where: { id: milestone.predecessorMilestoneId } });
            if (pred) {
                // Dependency check: FINISH_TO_START & FINISH_TO_FINISH require predecessor to be completed
                if (
                    milestone.dependencyType === DependencyType.FINISH_TO_START ||
                    milestone.dependencyType === DependencyType.FINISH_TO_FINISH
                ) {
                    if (pred.status !== MilestoneStatus.COMPLETED) {
                        return false;
                    }
                }
            }
        }

        return true;
    }

    async recordProgressLog(milestoneId: string, dto: RecordProgressLogDto, userId: string, correlationId?: string): Promise<ConstructionProgressLog> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();
        const corrId = correlationId || uuidv4();

        try {
            const milestone = await queryRunner.manager.findOne(ConstructionProjectMilestone, { where: { id: milestoneId } });
            if (!milestone) {
                throw new NotFoundException(`Milestone with ID ${milestoneId} not found`);
            }

            if (milestone.status === MilestoneStatus.COMPLETED) {
                throw new BadRequestException('Milestone is already completed');
            }

            // Predecessor constraints validation before recording PENDING progress
            if (milestone.predecessorMilestoneId) {
                const pred = await queryRunner.manager.findOne(ConstructionProjectMilestone, { where: { id: milestone.predecessorMilestoneId } });
                if (pred) {
                    if (dto.completionPercentage > 0) {
                        if (milestone.dependencyType === DependencyType.FINISH_TO_START) {
                            if (pred.status !== MilestoneStatus.COMPLETED) {
                                throw new BadRequestException(`Cannot start progress because predecessor milestone is not completed.`);
                            }
                        }
                        if (milestone.dependencyType === DependencyType.START_TO_START) {
                            if (pred.actualCompletionPercentage <= 0) {
                                throw new BadRequestException(`Cannot start progress because predecessor milestone has not started.`);
                            }
                        }
                    }
                }
            }

            const log = new ConstructionProgressLog();
            log.milestoneId = milestoneId;
            log.completionPercentage = dto.completionPercentage;
            log.engineerNotes = dto.engineerNotes || null;
            log.approvalStatus = ProgressApprovalStatus.PENDING;
            log.recordedBy = userId;
            log.recordedAt = new Date();

            const savedLog = await queryRunner.manager.save(ConstructionProgressLog, log);

            if (dto.photos && dto.photos.length > 0) {
                for (const photoDto of dto.photos) {
                    const photo = new ConstructionProgressPhoto();
                    photo.progressLogId = savedLog.id;
                    photo.storageProvider = photoDto.storageProvider;
                    photo.bucket = photoDto.bucket;
                    photo.key = photoDto.key;
                    photo.checksum = photoDto.checksum || null;
                    photo.latitude = photoDto.latitude ?? null;
                    photo.longitude = photoDto.longitude ?? null;
                    photo.capturedAt = new Date(photoDto.capturedAt);
                    photo.uploadedBy = userId;
                    await queryRunner.manager.save(ConstructionProgressPhoto, photo);
                }
            }

            await this.logAuditEvent(queryRunner.manager, 'PROGRESS_LOG_RECORDED', 'ProgressLog', savedLog.id, milestone.projectId, milestone.id, userId, corrId);

            this.eventPublisher.publish({
                eventId: uuidv4(),
                correlationId: corrId,
                entityType: 'ProgressLog',
                entityId: savedLog.id,
                projectId: milestone.projectId,
                milestoneId: milestone.id,
                userId,
                eventName: 'ProgressLogRecordedEvent',
                metadata: {
                    completionPercentage: savedLog.completionPercentage,
                },
            });

            await queryRunner.commitTransaction();
            return savedLog;
        } catch (err) {
            await queryRunner.rollbackTransaction();
            throw err;
        } finally {
            await queryRunner.release();
        }
    }

    async approveProgressLog(logId: string, dto: ApproveProgressLogDto, userId: string, correlationId?: string): Promise<ConstructionProgressLog> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();
        const corrId = correlationId || uuidv4();

        try {
            const log = await queryRunner.manager.findOne(ConstructionProgressLog, { where: { id: logId } });
            if (!log) {
                throw new NotFoundException(`Progress log with ID ${logId} not found`);
            }

            if (log.approvalStatus !== ProgressApprovalStatus.PENDING) {
                throw new BadRequestException('Progress log is not pending approval');
            }

            const milestone = await queryRunner.manager.findOne(ConstructionProjectMilestone, { where: { id: log.milestoneId } });
            if (!milestone) {
                throw new NotFoundException(`Milestone with ID ${log.milestoneId} not found`);
            }

            // Predecessor constraints double check upon approval
            if (milestone.predecessorMilestoneId) {
                const pred = await queryRunner.manager.findOne(ConstructionProjectMilestone, { where: { id: milestone.predecessorMilestoneId } });
                if (pred) {
                    if (log.completionPercentage > 0) {
                        if (milestone.dependencyType === DependencyType.FINISH_TO_START && pred.status !== MilestoneStatus.COMPLETED) {
                            throw new BadRequestException(`Cannot approve because predecessor milestone is not completed.`);
                        }
                        if (milestone.dependencyType === DependencyType.START_TO_START && pred.actualCompletionPercentage <= 0) {
                            throw new BadRequestException(`Cannot approve because predecessor milestone has not started.`);
                        }
                        if (milestone.dependencyType === DependencyType.FINISH_TO_FINISH && log.completionPercentage >= 100 && pred.status !== MilestoneStatus.COMPLETED) {
                            throw new BadRequestException(`Cannot approve 100% progress because predecessor is not completed.`);
                        }
                        if (milestone.dependencyType === DependencyType.START_TO_FINISH && log.completionPercentage >= 100 && pred.actualCompletionPercentage <= 0) {
                            throw new BadRequestException(`Cannot approve 100% progress because predecessor has not started.`);
                        }
                    }
                }
            }

            log.approvalStatus = ProgressApprovalStatus.APPROVED;
            log.approvedBy = userId;
            log.approvedAt = new Date();
            log.approvalRemarks = dto.approvalRemarks || null;

            const savedLog = await queryRunner.manager.save(ConstructionProgressLog, log);

            // Update milestone percentage
            milestone.actualCompletionPercentage = log.completionPercentage;

            if (log.completionPercentage >= 100) {
                const canComplete = await this.evaluateCompletionRules(milestone, queryRunner.manager);
                if (canComplete) {
                    milestone.status = MilestoneStatus.COMPLETED;
                    milestone.actualCompletionDate = new Date();
                } else {
                    milestone.status = MilestoneStatus.IN_PROGRESS;
                }
            } else if (log.completionPercentage > 0) {
                milestone.status = MilestoneStatus.IN_PROGRESS;
            } else {
                milestone.status = MilestoneStatus.PENDING;
            }

            await queryRunner.manager.save(ConstructionProjectMilestone, milestone);

            // Aggregate progress upwards
            if (milestone.parentMilestoneId) {
                await this.recalculateProgress(milestone.parentMilestoneId, queryRunner.manager);
            }

            await this.logAuditEvent(queryRunner.manager, 'PROGRESS_LOG_APPROVED', 'ProgressLog', savedLog.id, milestone.projectId, milestone.id, userId, corrId);

            this.eventPublisher.publish({
                eventId: uuidv4(),
                correlationId: corrId,
                entityType: 'ProgressLog',
                entityId: savedLog.id,
                projectId: milestone.projectId,
                milestoneId: milestone.id,
                userId,
                eventName: 'ProgressLogApprovedEvent',
                metadata: {
                    completionPercentage: savedLog.completionPercentage,
                },
            });

            await queryRunner.commitTransaction();
            return savedLog;
        } catch (err) {
            await queryRunner.rollbackTransaction();
            throw err;
        } finally {
            await queryRunner.release();
        }
    }

    async rejectProgressLog(logId: string, dto: ApproveProgressLogDto, userId: string, correlationId?: string): Promise<ConstructionProgressLog> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();
        const corrId = correlationId || uuidv4();

        try {
            const log = await queryRunner.manager.findOne(ConstructionProgressLog, { where: { id: logId } });
            if (!log) {
                throw new NotFoundException(`Progress log with ID ${logId} not found`);
            }

            if (log.approvalStatus !== ProgressApprovalStatus.PENDING) {
                throw new BadRequestException('Progress log is not pending approval');
            }

            const milestone = await queryRunner.manager.findOne(ConstructionProjectMilestone, { where: { id: log.milestoneId } });

            log.approvalStatus = ProgressApprovalStatus.REJECTED;
            log.rejectedBy = userId;
            log.rejectedAt = new Date();
            log.approvalRemarks = dto.approvalRemarks || null;

            const savedLog = await queryRunner.manager.save(ConstructionProgressLog, log);

            await this.logAuditEvent(queryRunner.manager, 'PROGRESS_LOG_REJECTED', 'ProgressLog', savedLog.id, milestone?.projectId || null, milestone?.id || null, userId, corrId);

            this.eventPublisher.publish({
                eventId: uuidv4(),
                correlationId: corrId,
                entityType: 'ProgressLog',
                entityId: savedLog.id,
                projectId: milestone?.projectId || null,
                milestoneId: milestone?.id || null,
                userId,
                eventName: 'ProgressLogRejectedEvent',
                metadata: {
                    remarks: log.approvalRemarks,
                },
            });

            await queryRunner.commitTransaction();
            return savedLog;
        } catch (err) {
            await queryRunner.rollbackTransaction();
            throw err;
        } finally {
            await queryRunner.release();
        }
    }

    async recordMaterialConsumption(dto: RecordConsumptionDto, userId: string, correlationId?: string): Promise<MaterialConsumption> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();
        const corrId = correlationId || uuidv4();

        try {
            const milestone = await queryRunner.manager.findOne(ConstructionProjectMilestone, { where: { id: dto.milestoneId } });
            if (!milestone) {
                throw new NotFoundException(`Milestone with ID ${dto.milestoneId} not found`);
            }

            const consumption = new MaterialConsumption();
            consumption.projectId = dto.projectId;
            consumption.milestoneId = dto.milestoneId;
            consumption.materialId = dto.materialId;
            consumption.quantityConsumed = dto.quantityConsumed;
            consumption.consumedBy = userId;
            consumption.consumedAt = new Date(dto.consumedAt);

            const saved = await queryRunner.manager.save(MaterialConsumption, consumption);

            await this.logAuditEvent(queryRunner.manager, 'MATERIAL_CONSUMED', 'MaterialConsumption', saved.id, saved.projectId, saved.milestoneId, userId, corrId);

            this.eventPublisher.publish({
                eventId: uuidv4(),
                correlationId: corrId,
                entityType: 'MaterialConsumption',
                entityId: saved.id,
                projectId: saved.projectId,
                milestoneId: saved.milestoneId,
                userId,
                eventName: 'MaterialConsumedEvent',
                metadata: {
                    materialId: saved.materialId,
                    quantityConsumed: saved.quantityConsumed,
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

    async calculateWorkingDaysBetween(startDate: Date, endDate: Date): Promise<number> {
        const start = new Date(startDate);
        const end = new Date(endDate);

        if (start > end) return 0;

        const startStr = start.toISOString().split('T')[0];
        const endStr = end.toISOString().split('T')[0];

        // Fetch all calendar settings in this range
        const calendars = await this.calendarRepo.findInDateRange(startStr, endStr);
        const calendarMap = new Map<string, boolean>();
        for (const cal of calendars) {
            calendarMap.set(cal.date, cal.isWorkingDay);
        }

        let workingDaysCount = 0;
        const current = new Date(start);

        while (current <= end) {
            const currentStr = current.toISOString().split('T')[0];

            if (calendarMap.has(currentStr)) {
                if (calendarMap.get(currentStr) === true) {
                    workingDaysCount++;
                }
            } else {
                const day = current.getDay();
                // Default: Sat (6) and Sun (0) are non-working, Mon-Fri are working
                if (day !== 0 && day !== 6) {
                    workingDaysCount++;
                }
            }

            current.setDate(current.getDate() + 1);
        }

        return workingDaysCount;
    }
}
