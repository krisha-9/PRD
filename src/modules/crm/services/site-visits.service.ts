import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { SiteVisitRepository } from '../repositories/site-visit.repository';
import { LeadRepository } from '../repositories/lead.repository';
import { UserRepository } from '../../../core/auth/repositories/user.repository';
import { AuditEventRepository } from '../../../core/auth/repositories/audit-event.repository';
import { AuditEventType } from '../../../core/auth/enums/audit-event-type.enum';
import { CreateSiteVisitDto } from '../dto/create-site-visit.dto';
import { UpdateSiteVisitDto } from '../dto/update-site-visit.dto';
import { SiteVisitSearchDto } from '../dto/site-visit-search.dto';
import { CompleteSiteVisitDto } from '../dto/complete-site-visit.dto';
import { SiteVisit } from '../entities/site-visit.entity';
import { SiteVisitStatus } from '../enums/site-visit-status.enum';
import { LeadStatus } from '../enums/lead-status.enum';

@Injectable()
export class SiteVisitsService {
    constructor(
        private readonly siteVisitRepo: SiteVisitRepository,
        private readonly leadRepo: LeadRepository,
        private readonly userRepo: UserRepository,
        private readonly auditEventRepo: AuditEventRepository,
    ) {}

    async scheduleVisit(dto: CreateSiteVisitDto, createdByUserId?: string): Promise<SiteVisit> {
        const lead = await this.leadRepo.findById(dto.leadId);
        if (!lead) {
            throw new NotFoundException(`Lead with ID ${dto.leadId} not found`);
        }

        const user = await this.userRepo.findById(dto.assignedUserId);
        if (!user) {
            throw new NotFoundException(`User with ID ${dto.assignedUserId} not found`);
        }

        const siteVisit = new SiteVisit();
        siteVisit.leadId = dto.leadId;
        siteVisit.assignedUserId = dto.assignedUserId;
        siteVisit.projectId = dto.projectId;
        siteVisit.visitDate = dto.visitDate;
        siteVisit.status = SiteVisitStatus.SCHEDULED;
        siteVisit.customerRemarks = dto.customerRemarks;
        siteVisit.createdBy = createdByUserId;

        const savedVisit = await this.siteVisitRepo.save(siteVisit);

        // Update Lead status if active and lower than SCHEDULED
        if (
            lead.status === LeadStatus.NEW ||
            lead.status === LeadStatus.ASSIGNED ||
            lead.status === LeadStatus.CONTACTED ||
            lead.status === LeadStatus.INTERESTED
        ) {
            lead.status = LeadStatus.SITE_VISIT_SCHEDULED;
            lead.updatedBy = createdByUserId;
            await this.leadRepo.save(lead);
        }

        await this.logCrmEvent(
            createdByUserId,
            'SITE_VISIT_SCHEDULED',
            savedVisit.id,
            savedVisit.leadId,
            null,
            SiteVisitStatus.SCHEDULED
        );

        return savedVisit;
    }

    async updateVisit(id: string, dto: UpdateSiteVisitDto, updatedByUserId?: string): Promise<SiteVisit> {
        const visit = await this.siteVisitRepo.findById(id);
        if (!visit) {
            throw new NotFoundException(`Site visit with ID ${id} not found`);
        }

        if (
            visit.status === SiteVisitStatus.COMPLETED ||
            visit.status === SiteVisitStatus.CANCELLED ||
            visit.status === SiteVisitStatus.NO_SHOW
        ) {
            throw new BadRequestException(`Cannot update site visit in a terminal state (${visit.status})`);
        }

        if (dto.leadId !== undefined) {
            const lead = await this.leadRepo.findById(dto.leadId);
            if (!lead) {
                throw new NotFoundException(`Lead with ID ${dto.leadId} not found`);
            }
            visit.leadId = dto.leadId;
        }

        if (dto.assignedUserId !== undefined) {
            const user = await this.userRepo.findById(dto.assignedUserId);
            if (!user) {
                throw new NotFoundException(`User with ID ${dto.assignedUserId} not found`);
            }
            visit.assignedUserId = dto.assignedUserId;
        }

        if (dto.visitDate !== undefined) {
            visit.visitDate = dto.visitDate;
        }

        if (dto.projectId !== undefined) {
            visit.projectId = dto.projectId;
        }

        if (dto.customerRemarks !== undefined) {
            visit.customerRemarks = dto.customerRemarks;
        }

        visit.updatedBy = updatedByUserId;
        const savedVisit = await this.siteVisitRepo.save(visit);

        await this.logCrmEvent(
            updatedByUserId,
            'SITE_VISIT_UPDATED',
            savedVisit.id,
            savedVisit.leadId,
            visit.status,
            visit.status,
            null,
            { updatedFields: Object.keys(dto) }
        );

        return savedVisit;
    }

    async confirmVisit(id: string, updatedByUserId?: string): Promise<SiteVisit> {
        const visit = await this.siteVisitRepo.findById(id);
        if (!visit) {
            throw new NotFoundException(`Site visit with ID ${id} not found`);
        }

        if (visit.status !== SiteVisitStatus.SCHEDULED) {
            throw new BadRequestException(`Only SCHEDULED site visits can be confirmed`);
        }

        const oldStatus = visit.status;
        visit.status = SiteVisitStatus.CONFIRMED;
        visit.updatedBy = updatedByUserId;
        const savedVisit = await this.siteVisitRepo.save(visit);

        await this.logCrmEvent(
            updatedByUserId,
            'SITE_VISIT_CONFIRMED',
            savedVisit.id,
            savedVisit.leadId,
            oldStatus,
            SiteVisitStatus.CONFIRMED
        );

        return savedVisit;
    }

    async completeVisit(id: string, dto: CompleteSiteVisitDto, completedByUserId?: string): Promise<SiteVisit> {
        const visit = await this.siteVisitRepo.findById(id);
        if (!visit) {
            throw new NotFoundException(`Site visit with ID ${id} not found`);
        }

        if (visit.status !== SiteVisitStatus.CONFIRMED) {
            throw new BadRequestException(`Only CONFIRMED site visits can be completed`);
        }

        const oldStatus = visit.status;
        visit.status = SiteVisitStatus.COMPLETED;
        visit.feedback = dto.feedback;
        visit.customerRemarks = dto.customerRemarks ?? visit.customerRemarks;
        visit.salesRemarks = dto.salesRemarks;
        visit.attended = dto.attended;
        visit.completedAt = new Date();
        visit.updatedBy = completedByUserId;

        const savedVisit = await this.siteVisitRepo.save(visit);

        // Update Lead status to SITE_VISIT_COMPLETED
        const lead = await this.leadRepo.findById(visit.leadId);
        if (lead && lead.status === LeadStatus.SITE_VISIT_SCHEDULED) {
            lead.status = LeadStatus.SITE_VISIT_COMPLETED;
            lead.updatedBy = completedByUserId;
            await this.leadRepo.save(lead);
        }

        await this.logCrmEvent(
            completedByUserId,
            'SITE_VISIT_COMPLETED',
            savedVisit.id,
            savedVisit.leadId,
            oldStatus,
            SiteVisitStatus.COMPLETED,
            dto.feedback
        );

        return savedVisit;
    }

    async cancelVisit(id: string, updatedByUserId?: string): Promise<SiteVisit> {
        const visit = await this.siteVisitRepo.findById(id);
        if (!visit) {
            throw new NotFoundException(`Site visit with ID ${id} not found`);
        }

        if (
            visit.status === SiteVisitStatus.COMPLETED ||
            visit.status === SiteVisitStatus.CANCELLED ||
            visit.status === SiteVisitStatus.NO_SHOW
        ) {
            throw new BadRequestException(`Cannot cancel site visit in a terminal state (${visit.status})`);
        }

        const oldStatus = visit.status;
        visit.status = SiteVisitStatus.CANCELLED;
        visit.updatedBy = updatedByUserId;
        const savedVisit = await this.siteVisitRepo.save(visit);

        await this.logCrmEvent(
            updatedByUserId,
            'SITE_VISIT_CANCELLED',
            savedVisit.id,
            savedVisit.leadId,
            oldStatus,
            SiteVisitStatus.CANCELLED
        );

        return savedVisit;
    }

    async rescheduleVisit(id: string, newVisitDate: Date, updatedByUserId?: string): Promise<SiteVisit> {
        const visit = await this.siteVisitRepo.findById(id);
        if (!visit) {
            throw new NotFoundException(`Site visit with ID ${id} not found`);
        }

        if (
            visit.status === SiteVisitStatus.COMPLETED ||
            visit.status === SiteVisitStatus.CANCELLED ||
            visit.status === SiteVisitStatus.NO_SHOW
        ) {
            throw new BadRequestException(`Cannot reschedule site visit in a terminal state (${visit.status})`);
        }

        const oldStatus = visit.status;
        visit.visitDate = newVisitDate;
        visit.status = SiteVisitStatus.SCHEDULED; // Rescheduled visits go back to SCHEDULED
        visit.updatedBy = updatedByUserId;
        const savedVisit = await this.siteVisitRepo.save(visit);

        await this.logCrmEvent(
            updatedByUserId,
            'SITE_VISIT_RESCHEDULED',
            savedVisit.id,
            savedVisit.leadId,
            oldStatus,
            SiteVisitStatus.SCHEDULED,
            null,
            { newVisitDate: newVisitDate.toISOString() }
        );

        return savedVisit;
    }

    async markNoShow(id: string, updatedByUserId?: string): Promise<SiteVisit> {
        const visit = await this.siteVisitRepo.findById(id);
        if (!visit) {
            throw new NotFoundException(`Site visit with ID ${id} not found`);
        }

        if (
            visit.status === SiteVisitStatus.COMPLETED ||
            visit.status === SiteVisitStatus.CANCELLED ||
            visit.status === SiteVisitStatus.NO_SHOW
        ) {
            throw new BadRequestException(`Cannot mark site visit as no-show in a terminal state (${visit.status})`);
        }

        const oldStatus = visit.status;
        visit.status = SiteVisitStatus.NO_SHOW;
        visit.updatedBy = updatedByUserId;
        const savedVisit = await this.siteVisitRepo.save(visit);

        await this.logCrmEvent(
            updatedByUserId,
            'SITE_VISIT_NO_SHOW',
            savedVisit.id,
            savedVisit.leadId,
            oldStatus,
            SiteVisitStatus.NO_SHOW
        );

        return savedVisit;
    }

    async getUpcomingVisits(): Promise<SiteVisit[]> {
        return this.siteVisitRepo.findUpcomingVisits();
    }

    async getVisitHistory(leadId: string): Promise<SiteVisit[]> {
        return this.siteVisitRepo.findByLead(leadId);
    }

    async getVisit(id: string): Promise<SiteVisit> {
        const visit = await this.siteVisitRepo.findById(id);
        if (!visit) {
            throw new NotFoundException(`Site visit with ID ${id} not found`);
        }
        return visit;
    }

    async searchVisits(filters: SiteVisitSearchDto): Promise<{ items: SiteVisit[]; total: number }> {
        return this.siteVisitRepo.paginate(filters);
    }

    private async logCrmEvent(
        userId: string | undefined,
        action: string,
        siteVisitId: string,
        leadId: string,
        oldStatus: SiteVisitStatus | null,
        newStatus: SiteVisitStatus,
        feedback: string | null = null,
        metadata: Record<string, any> = {}
    ) {
        try {
            const auditEvent = {
                eventType: AuditEventType.CRM_EVENT,
                module: 'CRM',
                action,
                entityType: 'SiteVisit',
                entityId: siteVisitId,
                metadata: {
                    siteVisitId,
                    leadId,
                    userId,
                    oldStatus,
                    newStatus,
                    feedback,
                    ...metadata,
                    timestamp: new Date().toISOString(),
                },
                userId,
            };
            await this.auditEventRepo.save(auditEvent as any);
        } catch (err) {
            // Silently absorb errors to prevent breaking core logic
        }
    }
}
