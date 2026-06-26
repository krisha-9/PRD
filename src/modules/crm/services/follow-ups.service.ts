import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { FollowUpRepository } from '../repositories/follow-up.repository';
import { LeadRepository } from '../repositories/lead.repository';
import { UserRepository } from '../../../core/auth/repositories/user.repository';
import { AuditEventRepository } from '../../../core/auth/repositories/audit-event.repository';
import { AuditEventType } from '../../../core/auth/enums/audit-event-type.enum';
import { CreateFollowUpDto } from '../dto/create-follow-up.dto';
import { UpdateFollowUpDto } from '../dto/update-follow-up.dto';
import { FollowUpSearchDto } from '../dto/follow-up-search.dto';
import { FollowUp } from '../entities/follow-up.entity';
import { FollowUpStatus } from '../enums/follow-up-status.enum';

@Injectable()
export class FollowUpsService {
    constructor(
        private readonly followUpRepo: FollowUpRepository,
        private readonly leadRepo: LeadRepository,
        private readonly userRepo: UserRepository,
        private readonly auditEventRepo: AuditEventRepository,
    ) {}

    async createFollowUp(dto: CreateFollowUpDto, createdByUserId?: string): Promise<FollowUp> {
        const lead = await this.leadRepo.findById(dto.leadId);
        if (!lead) {
            throw new NotFoundException(`Lead with ID ${dto.leadId} not found`);
        }

        const user = await this.userRepo.findById(dto.assignedUserId);
        if (!user) {
            throw new NotFoundException(`User with ID ${dto.assignedUserId} not found`);
        }

        const followUp = new FollowUp();
        followUp.leadId = dto.leadId;
        followUp.assignedUserId = dto.assignedUserId;
        followUp.followUpType = dto.followUpType;
        followUp.status = FollowUpStatus.PENDING;
        followUp.scheduledAt = dto.scheduledAt;
        followUp.remarks = dto.remarks;
        followUp.createdBy = createdByUserId;

        const savedFollowUp = await this.followUpRepo.save(followUp);

        await this.logCrmEvent(
            createdByUserId,
            'FOLLOWUP_CREATED',
            savedFollowUp.id,
            savedFollowUp.leadId,
            null,
            FollowUpStatus.PENDING
        );

        return savedFollowUp;
    }

    async updateFollowUp(id: string, dto: UpdateFollowUpDto, updatedByUserId?: string): Promise<FollowUp> {
        const followUp = await this.followUpRepo.findById(id);
        if (!followUp) {
            throw new NotFoundException(`Follow-up with ID ${id} not found`);
        }

        if (followUp.status !== FollowUpStatus.PENDING) {
            throw new BadRequestException(`Only PENDING follow-ups can be updated`);
        }

        if (dto.leadId !== undefined) {
            const lead = await this.leadRepo.findById(dto.leadId);
            if (!lead) {
                throw new NotFoundException(`Lead with ID ${dto.leadId} not found`);
            }
            followUp.leadId = dto.leadId;
        }

        if (dto.assignedUserId !== undefined) {
            const user = await this.userRepo.findById(dto.assignedUserId);
            if (!user) {
                throw new NotFoundException(`User with ID ${dto.assignedUserId} not found`);
            }
            followUp.assignedUserId = dto.assignedUserId;
        }

        if (dto.followUpType !== undefined) {
            followUp.followUpType = dto.followUpType;
        }

        if (dto.scheduledAt !== undefined) {
            followUp.scheduledAt = dto.scheduledAt;
        }

        if (dto.remarks !== undefined) {
            followUp.remarks = dto.remarks;
        }

        if (dto.outcome !== undefined) {
            followUp.outcome = dto.outcome;
        }

        followUp.updatedBy = updatedByUserId;
        const savedFollowUp = await this.followUpRepo.save(followUp);

        await this.logCrmEvent(
            updatedByUserId,
            'FOLLOWUP_UPDATED',
            savedFollowUp.id,
            savedFollowUp.leadId,
            followUp.status,
            followUp.status,
            { updatedFields: Object.keys(dto) }
        );

        return savedFollowUp;
    }

    async completeFollowUp(id: string, outcome?: string, completedByUserId?: string): Promise<FollowUp> {
        const followUp = await this.followUpRepo.findById(id);
        if (!followUp) {
            throw new NotFoundException(`Follow-up with ID ${id} not found`);
        }

        if (followUp.status !== FollowUpStatus.PENDING) {
            throw new BadRequestException(`Only PENDING follow-ups can be completed`);
        }

        const oldStatus = followUp.status;
        followUp.status = FollowUpStatus.COMPLETED;
        followUp.completedAt = new Date();
        if (outcome !== undefined) {
            followUp.outcome = outcome;
        }
        followUp.updatedBy = completedByUserId;

        const savedFollowUp = await this.followUpRepo.save(followUp);

        await this.logCrmEvent(
            completedByUserId,
            'FOLLOWUP_COMPLETED',
            savedFollowUp.id,
            savedFollowUp.leadId,
            oldStatus,
            FollowUpStatus.COMPLETED,
            { outcome }
        );

        return savedFollowUp;
    }

    async missFollowUp(id: string, updatedByUserId?: string): Promise<FollowUp> {
        const followUp = await this.followUpRepo.findById(id);
        if (!followUp) {
            throw new NotFoundException(`Follow-up with ID ${id} not found`);
        }

        if (followUp.status !== FollowUpStatus.PENDING) {
            throw new BadRequestException(`Only PENDING follow-ups can be marked as missed`);
        }

        const oldStatus = followUp.status;
        followUp.status = FollowUpStatus.MISSED;
        followUp.updatedBy = updatedByUserId;

        const savedFollowUp = await this.followUpRepo.save(followUp);

        await this.logCrmEvent(
            updatedByUserId,
            'FOLLOWUP_MISSED',
            savedFollowUp.id,
            savedFollowUp.leadId,
            oldStatus,
            FollowUpStatus.MISSED
        );

        return savedFollowUp;
    }

    async cancelFollowUp(id: string, updatedByUserId?: string): Promise<FollowUp> {
        const followUp = await this.followUpRepo.findById(id);
        if (!followUp) {
            throw new NotFoundException(`Follow-up with ID ${id} not found`);
        }

        if (followUp.status !== FollowUpStatus.PENDING) {
            throw new BadRequestException(`Only PENDING follow-ups can be cancelled`);
        }

        const oldStatus = followUp.status;
        followUp.status = FollowUpStatus.CANCELLED;
        followUp.updatedBy = updatedByUserId;

        const savedFollowUp = await this.followUpRepo.save(followUp);

        await this.logCrmEvent(
            updatedByUserId,
            'FOLLOWUP_CANCELLED',
            savedFollowUp.id,
            savedFollowUp.leadId,
            oldStatus,
            FollowUpStatus.CANCELLED
        );

        return savedFollowUp;
    }

    async rescheduleFollowUp(id: string, newScheduledAt: Date, updatedByUserId?: string): Promise<FollowUp> {
        const followUp = await this.followUpRepo.findById(id);
        if (!followUp) {
            throw new NotFoundException(`Follow-up with ID ${id} not found`);
        }

        if (followUp.status !== FollowUpStatus.PENDING) {
            throw new BadRequestException(`Only PENDING follow-ups can be rescheduled`);
        }

        const oldStatus = followUp.status;
        // Follow-up remains PENDING on rescheduling
        followUp.scheduledAt = newScheduledAt;
        followUp.status = FollowUpStatus.PENDING;
        followUp.updatedBy = updatedByUserId;

        const savedFollowUp = await this.followUpRepo.save(followUp);

        await this.logCrmEvent(
            updatedByUserId,
            'FOLLOWUP_RESCHEDULED',
            savedFollowUp.id,
            savedFollowUp.leadId,
            oldStatus,
            FollowUpStatus.PENDING,
            { newScheduledAt: newScheduledAt.toISOString() }
        );

        return savedFollowUp;
    }

    async getFollowUp(id: string): Promise<FollowUp> {
        const followUp = await this.followUpRepo.findById(id);
        if (!followUp) {
            throw new NotFoundException(`Follow-up with ID ${id} not found`);
        }
        return followUp;
    }

    async searchFollowUps(filters: FollowUpSearchDto): Promise<{ items: FollowUp[]; total: number }> {
        return this.followUpRepo.paginate(filters);
    }

    private async logCrmEvent(
        userId: string | undefined,
        action: string,
        followUpId: string,
        leadId: string,
        oldStatus: FollowUpStatus | null,
        newStatus: FollowUpStatus,
        metadata: Record<string, any> = {}
    ) {
        try {
            const auditEvent = {
                eventType: AuditEventType.CRM_EVENT,
                module: 'CRM',
                action,
                entityType: 'FollowUp',
                entityId: followUpId,
                metadata: {
                    followUpId,
                    leadId,
                    userId,
                    oldStatus,
                    newStatus,
                    ...metadata,
                    timestamp: new Date().toISOString(),
                },
                userId,
            };
            await this.auditEventRepo.save(auditEvent as any);
        } catch (err) {
            // Silently absorb errors to prevent breaking core operations
        }
    }
}
