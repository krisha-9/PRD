import { Injectable, NotFoundException, BadRequestException, OnModuleInit } from '@nestjs/common';
import { LeadRepository } from '../repositories/lead.repository';
import { LeadNoteRepository } from '../repositories/lead-note.repository';
import { AuditEventRepository } from '../../../core/auth/repositories/audit-event.repository';
import { AuditEventType } from '../../../core/auth/enums/audit-event-type.enum';
import { CreateLeadDto } from '../dto/create-lead.dto';
import { UpdateLeadDto } from '../dto/update-lead.dto';
import { LeadSearchDto } from '../dto/lead-search.dto';
import { Lead } from '../entities/lead.entity';
import { LeadNote } from '../entities/lead-note.entity';
import { LeadStatus, LEAD_STATUS_TRANSITIONS } from '../enums/lead-status.enum';

@Injectable()
export class LeadsService implements OnModuleInit {
    constructor(
        private readonly leadRepo: LeadRepository,
        private readonly leadNoteRepo: LeadNoteRepository,
        private readonly auditEventRepo: AuditEventRepository
    ) {}

    /**
     * Runs on module initialization to ensure the lead number sequence exists in PostgreSQL.
     */
    async onModuleInit() {
        try {
            await this.leadRepo.getQueryBuilder('lead').connection.query(
                `CREATE SEQUENCE IF NOT EXISTS lead_number_seq START WITH 1 INCREMENT BY 1;`
            );
        } catch (err) {
            // Log sequence creation warning or ignore if sequence exists
        }
    }

    /**
     * Helper to retrieve next lead number safely using Postgres sequence.
     */
    private async generateLeadNumber(): Promise<string> {
        const result = await this.leadRepo.getQueryBuilder('lead').connection.query(
            `SELECT nextval('lead_number_seq') as val;`
        );
        const nextVal = parseInt(result[0].val, 10);
        return `LEAD-${nextVal.toString().padStart(6, '0')}`;
    }

    /**
     * Creates a new lead. Generates sequence lead number and saves audit event.
     */
    async createLead(dto: CreateLeadDto, createdByUserId?: string): Promise<Lead> {
        const lead = new Lead();
        lead.leadNumber = await this.generateLeadNumber();
        lead.firstName = dto.firstName;
        lead.lastName = dto.lastName;
        lead.email = dto.email;
        lead.phone = dto.phone;
        lead.source = dto.source;
        lead.status = dto.status ?? LeadStatus.NEW;
        lead.projectInterested = dto.projectInterested;
        lead.budget = dto.budget;
        lead.remarks = dto.remarks;
        lead.metadata = dto.metadata;
        lead.createdBy = createdByUserId;

        if (dto.assignedToUserId) {
            lead.assignedToUserId = dto.assignedToUserId;
            lead.assignedAt = new Date();
            lead.assignedBy = createdByUserId;
        }

        lead.leadOwnerId = dto.leadOwnerId ?? createdByUserId;

        const savedLead = await this.leadRepo.save(lead);

        // Audit Event
        await this.logCrmEvent(
            createdByUserId,
            'LEAD_CREATED',
            savedLead.id,
            { leadNumber: savedLead.leadNumber }
        );

        return savedLead;
    }

    /**
     * Updates lead. Captures assignment changes and updates timestamps.
     */
    async updateLead(id: string, dto: UpdateLeadDto, updatedByUserId?: string): Promise<Lead> {
        const lead = await this.getLead(id);

        if (dto.firstName !== undefined) lead.firstName = dto.firstName;
        if (dto.lastName !== undefined) lead.lastName = dto.lastName;
        if (dto.email !== undefined) lead.email = dto.email;
        if (dto.phone !== undefined) lead.phone = dto.phone;
        if (dto.source !== undefined) lead.source = dto.source;
        if (dto.projectInterested !== undefined) lead.projectInterested = dto.projectInterested;
        if (dto.budget !== undefined) lead.budget = dto.budget;
        if (dto.remarks !== undefined) lead.remarks = dto.remarks;
        if (dto.metadata !== undefined) lead.metadata = dto.metadata;
        lead.updatedBy = updatedByUserId;

        if (dto.assignedToUserId !== undefined && dto.assignedToUserId !== lead.assignedToUserId) {
            lead.assignedToUserId = dto.assignedToUserId;
            lead.assignedAt = dto.assignedToUserId ? new Date() : undefined;
            lead.assignedBy = dto.assignedToUserId ? updatedByUserId : undefined;
        }

        if (dto.leadOwnerId !== undefined) {
            lead.leadOwnerId = dto.leadOwnerId;
        }

        // Check if status changed via update
        if (dto.status !== undefined && dto.status !== lead.status) {
            this.validateStatusTransition(lead.status, dto.status);
            const oldStatus = lead.status;
            lead.status = dto.status;

            const savedLead = await this.leadRepo.save(lead);
            await this.logCrmEvent(updatedByUserId, 'LEAD_STATUS_CHANGED', savedLead.id, {
                oldStatus,
                newStatus: dto.status,
            });
            return savedLead;
        }

        const savedLead = await this.leadRepo.save(lead);

        await this.logCrmEvent(updatedByUserId, 'LEAD_UPDATED', savedLead.id, {
            updatedFields: Object.keys(dto),
        });

        return savedLead;
    }

    /**
     * Soft-deletes a lead.
     */
    async deleteLead(id: string, deletedByUserId?: string): Promise<void> {
        const lead = await this.getLead(id);
        await this.leadRepo.softDelete(lead.id);

        await this.logCrmEvent(deletedByUserId, 'LEAD_DELETED', lead.id, {
            leadNumber: lead.leadNumber,
        });
    }

    /**
     * Retrieves a lead by ID. Throws NotFoundException if not found or soft-deleted.
     */
    async getLead(id: string): Promise<Lead> {
        const lead = await this.leadRepo.findById(id);
        if (!lead) {
            throw new NotFoundException(`Lead with ID ${id} not found`);
        }
        return lead;
    }

    /**
     * Searches and paginates active leads.
     */
    async searchLeads(filters: LeadSearchDto): Promise<{ items: Lead[]; total: number }> {
        return this.leadRepo.paginate(filters);
    }

    /**
     * Transitions lead status using standard state-machine validations.
     */
    async changeLeadStatus(id: string, newStatus: LeadStatus, updatedByUserId?: string): Promise<Lead> {
        const lead = await this.getLead(id);
        const oldStatus = lead.status;

        this.validateStatusTransition(oldStatus, newStatus);

        lead.status = newStatus;
        lead.updatedBy = updatedByUserId;
        const savedLead = await this.leadRepo.save(lead);

        await this.logCrmEvent(updatedByUserId, 'LEAD_STATUS_CHANGED', savedLead.id, {
            oldStatus,
            newStatus,
        });

        return savedLead;
    }

    /**
     * Appends an interaction note to a lead.
     */
    async addLeadNote(leadId: string, note: string, createdByUserId: string): Promise<LeadNote> {
        const lead = await this.getLead(leadId);

        const savedNote = await this.leadNoteRepo.createNote(lead.id, note, createdByUserId);

        await this.logCrmEvent(createdByUserId, 'LEAD_NOTE_ADDED', lead.id, {
            noteId: savedNote.id,
        });

        return savedNote;
    }

    /**
     * Lists interaction notes for a lead in reverse chronological order.
     */
    async getLeadNotes(leadId: string): Promise<LeadNote[]> {
        const lead = await this.getLead(leadId);
        return this.leadNoteRepo.getLeadNotes(lead.id);
    }

    /**
     * Validates transitions between LeadStatus.
     */
    private validateStatusTransition(current: LeadStatus, target: LeadStatus) {
        if (current === target) return;

        // Terminal state checks
        if (current === LeadStatus.BOOKING || current === LeadStatus.LOST) {
            throw new BadRequestException(
                `Cannot transition lead from terminal status '${current}' to '${target}'`
            );
        }

        const allowedTransitions = LEAD_STATUS_TRANSITIONS[current] || [];
        if (!allowedTransitions.includes(target)) {
            throw new BadRequestException(
                `Transition from status '${current}' to '${target}' is not allowed`
            );
        }
    }

    /**
     * Helper to log CRM events.
     */
    private async logCrmEvent(
        userId: string | undefined,
        action: string,
        entityId: string,
        metadata: Record<string, any>
    ) {
        try {
            const auditEvent = {
                eventType: AuditEventType.CRM_EVENT,
                module: 'CRM',
                action,
                entityType: 'Lead',
                entityId,
                metadata: {
                    ...metadata,
                    timestamp: new Date().toISOString(),
                },
                userId,
            };
            await this.auditEventRepo.save(auditEvent as any);
        } catch (err) {
            // Silently absorb audit event save errors to not break core flows
        }
    }
}
