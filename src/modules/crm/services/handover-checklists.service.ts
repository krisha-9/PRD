import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { HandoverChecklistRepository } from '../repositories/handover-checklist.repository';
import { PossessionRepository } from '../repositories/possession.repository';
import { CreateChecklistDto } from '../dto/create-checklist.dto';
import { UpdateChecklistDto } from '../dto/update-checklist.dto';
import { HandoverChecklist } from '../entities/handover-checklist.entity';
import { PossessionStatus } from '../enums/possession-status.enum';
import { AuditEventRepository } from '../../../core/auth/repositories/audit-event.repository';
import { AuditEvent } from '../../../core/auth/entities/audit-event.entity';
import { AuditEventType } from '../../../core/auth/enums/audit-event-type.enum';

@Injectable()
export class HandoverChecklistsService {
    constructor(
        private readonly checklistRepo: HandoverChecklistRepository,
        private readonly possessionRepo: PossessionRepository,
        private readonly auditEventRepo: AuditEventRepository,
        private readonly dataSource: DataSource,
    ) {}

    private async verifyPossessionNotCompleted(possessionId: string, userRoles: string[] = []) {
        const possession = await this.possessionRepo.findById(possessionId);
        if (!possession) {
            throw new NotFoundException(`Possession with ID ${possessionId} not found`);
        }

        if (possession.status === PossessionStatus.COMPLETED && !userRoles.includes('admin')) {
            throw new BadRequestException('Cannot modify checklist items for completed possessions');
        }
    }

    private async logEvent(
        manager: EntityManager,
        action: string,
        item: HandoverChecklist,
        userId?: string,
        correlationId?: string
    ) {
        const corrId = correlationId || uuidv4();
        const auditEvent = {
            eventType: AuditEventType.CRM_EVENT,
            module: 'CRM',
            action,
            entityType: 'HandoverChecklist',
            entityId: item.id,
            metadata: {
                possessionId: item.possessionId,
                checklistItem: item.checklistItem,
                completed: item.completed,
                remarks: item.remarks,
                timestamp: new Date().toISOString(),
            },
            userId,
            correlationId: corrId,
        };
        await manager.save(AuditEvent, auditEvent);
    }

    async createChecklistItem(
        dto: CreateChecklistDto,
        userId?: string,
        userRoles: string[] = [],
        correlationId?: string
    ): Promise<HandoverChecklist> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();

        const corrId = correlationId || uuidv4();

        try {
            await this.verifyPossessionNotCompleted(dto.possessionId, userRoles);

            const item = new HandoverChecklist();
            item.possessionId = dto.possessionId;
            item.checklistItem = dto.checklistItem;
            item.remarks = dto.remarks || null;
            item.completed = false;

            const saved = await queryRunner.manager.save(HandoverChecklist, item);
            await this.logEvent(queryRunner.manager, 'CHECKLIST_ITEM_CREATED', saved, userId, corrId);

            await queryRunner.commitTransaction();
            return saved;
        } catch (err) {
            await queryRunner.rollbackTransaction();
            throw err;
        } finally {
            await queryRunner.release();
        }
    }

    async updateChecklistItem(
        id: string,
        dto: UpdateChecklistDto,
        userId?: string,
        userRoles: string[] = [],
        correlationId?: string
    ): Promise<HandoverChecklist> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();

        const corrId = correlationId || uuidv4();

        try {
            const item = await queryRunner.manager.findOne(HandoverChecklist, { where: { id } });
            if (!item) {
                throw new NotFoundException(`Checklist item with ID ${id} not found`);
            }

            await this.verifyPossessionNotCompleted(item.possessionId, userRoles);

            if (dto.completed !== undefined) {
                if (dto.completed && !item.completed) {
                    item.completed = true;
                    item.completedBy = userId || null;
                    item.completedAt = new Date();
                } else if (!dto.completed && item.completed) {
                    item.completed = false;
                    item.completedBy = null;
                    item.completedAt = null;
                }
            }

            if (dto.remarks !== undefined) {
                item.remarks = dto.remarks;
            }

            const saved = await queryRunner.manager.save(HandoverChecklist, item);
            await this.logEvent(queryRunner.manager, 'CHECKLIST_ITEM_UPDATED', saved, userId, corrId);

            await queryRunner.commitTransaction();
            return saved;
        } catch (err) {
            await queryRunner.rollbackTransaction();
            throw err;
        } finally {
            await queryRunner.release();
        }
    }

    async deleteChecklistItem(
        id: string,
        userId?: string,
        userRoles: string[] = [],
        correlationId?: string
    ): Promise<void> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();

        const corrId = correlationId || uuidv4();

        try {
            const item = await queryRunner.manager.findOne(HandoverChecklist, { where: { id } });
            if (!item) {
                throw new NotFoundException(`Checklist item with ID ${id} not found`);
            }

            await this.verifyPossessionNotCompleted(item.possessionId, userRoles);

            await queryRunner.manager.softDelete(HandoverChecklist, id);

            const auditEvent = {
                eventType: AuditEventType.CRM_EVENT,
                module: 'CRM',
                action: 'CHECKLIST_ITEM_DELETED',
                entityType: 'HandoverChecklist',
                entityId: id,
                metadata: {
                    possessionId: item.possessionId,
                    checklistItem: item.checklistItem,
                    timestamp: new Date().toISOString(),
                },
                userId,
                correlationId: corrId,
            };
            await queryRunner.manager.save(AuditEvent, auditEvent);

            await queryRunner.commitTransaction();
        } catch (err) {
            await queryRunner.rollbackTransaction();
            throw err;
        } finally {
            await queryRunner.release();
        }
    }

    async getChecklistByPossession(possessionId: string): Promise<HandoverChecklist[]> {
        return this.checklistRepo.findByPossession(possessionId);
    }
}
