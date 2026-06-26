import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NegotiationRepository } from '../repositories/negotiation.repository';
import { LeadRepository } from '../repositories/lead.repository';
import { UserRepository } from '../../../core/auth/repositories/user.repository';
import { AuditEventRepository } from '../../../core/auth/repositories/audit-event.repository';
import { AuditEventType } from '../../../core/auth/enums/audit-event-type.enum';
import { CreateNegotiationDto } from '../dto/create-negotiation.dto';
import { UpdateNegotiationDto } from '../dto/update-negotiation.dto';
import { NegotiationSearchDto } from '../dto/negotiation-search.dto';
import { Negotiation } from '../entities/negotiation.entity';
import { NegotiationHistory } from '../entities/negotiation-history.entity';
import { NegotiationStatus } from '../enums/negotiation-status.enum';
import { LeadStatus } from '../enums/lead-status.enum';
import { ConversionStatus } from '../enums/conversion-status.enum';

@Injectable()
export class NegotiationsService {
    constructor(
        private readonly negotiationRepo: NegotiationRepository,
        private readonly leadRepo: LeadRepository,
        private readonly userRepo: UserRepository,
        private readonly auditEventRepo: AuditEventRepository,
        @InjectRepository(NegotiationHistory)
        private readonly historyRepo: Repository<NegotiationHistory>,
    ) {}

    async createNegotiation(dto: CreateNegotiationDto, createdByUserId?: string): Promise<Negotiation> {
        const lead = await this.leadRepo.findById(dto.leadId);
        if (!lead) {
            throw new NotFoundException(`Lead with ID ${dto.leadId} not found`);
        }

        const user = await this.userRepo.findById(dto.assignedUserId);
        if (!user) {
            throw new NotFoundException(`User with ID ${dto.assignedUserId} not found`);
        }

        const negotiation = new Negotiation();
        negotiation.leadId = dto.leadId;
        negotiation.assignedUserId = dto.assignedUserId;
        negotiation.expectedValue = dto.expectedValue;
        negotiation.customerBudget = dto.customerBudget;
        negotiation.notes = dto.notes;
        negotiation.status = NegotiationStatus.OPEN;
        negotiation.createdBy = createdByUserId;

        const saved = await this.negotiationRepo.save(negotiation);

        // Update Lead Status to NEGOTIATION and conversion status to NEGOTIATION
        lead.status = LeadStatus.NEGOTIATION;
        lead.conversionStatus = ConversionStatus.NEGOTIATION;
        lead.updatedBy = createdByUserId;
        await this.leadRepo.save(lead);

        await this.logCrmEvent(
            createdByUserId,
            'NEGOTIATION_CREATED',
            saved.id,
            saved.leadId,
            null,
            NegotiationStatus.OPEN
        );

        return saved;
    }

    async updateNegotiation(id: string, dto: UpdateNegotiationDto, updatedByUserId?: string): Promise<Negotiation> {
        const negotiation = await this.negotiationRepo.findById(id);
        if (!negotiation) {
            throw new NotFoundException(`Negotiation with ID ${id} not found`);
        }

        if (
            negotiation.status === NegotiationStatus.ACCEPTED ||
            negotiation.status === NegotiationStatus.REJECTED ||
            negotiation.status === NegotiationStatus.CLOSED
        ) {
            throw new BadRequestException(`Cannot update negotiation in terminal status (${negotiation.status})`);
        }

        // Check if value/discount changed to log history
        const hasValueChanges =
            (dto.expectedValue !== undefined && dto.expectedValue !== negotiation.expectedValue) ||
            (dto.offeredValue !== undefined && dto.offeredValue !== negotiation.offeredValue) ||
            (dto.discountAmount !== undefined && dto.discountAmount !== negotiation.discountAmount) ||
            (dto.discountPercentage !== undefined && dto.discountPercentage !== negotiation.discountPercentage);

        if (hasValueChanges) {
            const history = new NegotiationHistory();
            history.negotiationId = negotiation.id;
            history.oldOfferValue = negotiation.offeredValue;
            history.newOfferValue = dto.offeredValue !== undefined ? dto.offeredValue : negotiation.offeredValue;
            history.oldDiscount = negotiation.discountPercentage;
            history.newDiscount = dto.discountPercentage !== undefined ? dto.discountPercentage : negotiation.discountPercentage;
            history.remarks = dto.remarks ?? 'Offer revision';
            history.changedBy = updatedByUserId;
            await this.historyRepo.save(history);
        }

        if (dto.expectedValue !== undefined) negotiation.expectedValue = dto.expectedValue;
        if (dto.offeredValue !== undefined) negotiation.offeredValue = dto.offeredValue;
        if (dto.discountAmount !== undefined) negotiation.discountAmount = dto.discountAmount;
        if (dto.discountPercentage !== undefined) negotiation.discountPercentage = dto.discountPercentage;
        if (dto.customerBudget !== undefined) negotiation.customerBudget = dto.customerBudget;
        if (dto.notes !== undefined) negotiation.notes = dto.notes;

        // Auto move OPEN to IN_PROGRESS when update is performed
        const oldStatus = negotiation.status;
        if (negotiation.status === NegotiationStatus.OPEN) {
            negotiation.status = NegotiationStatus.IN_PROGRESS;
        }

        negotiation.updatedBy = updatedByUserId;
        const saved = await this.negotiationRepo.save(negotiation);

        await this.logCrmEvent(
            updatedByUserId,
            'NEGOTIATION_UPDATED',
            saved.id,
            saved.leadId,
            oldStatus,
            saved.status,
            { updatedFields: Object.keys(dto) }
        );

        return saved;
    }

    async shareOffer(id: string, updatedByUserId?: string): Promise<Negotiation> {
        const negotiation = await this.negotiationRepo.findById(id);
        if (!negotiation) {
            throw new NotFoundException(`Negotiation with ID ${id} not found`);
        }

        if (negotiation.status !== NegotiationStatus.IN_PROGRESS) {
            throw new BadRequestException(`Only IN_PROGRESS negotiations can move to OFFER_SHARED`);
        }

        const oldStatus = negotiation.status;
        negotiation.status = NegotiationStatus.OFFER_SHARED;
        negotiation.updatedBy = updatedByUserId;
        const saved = await this.negotiationRepo.save(negotiation);

        await this.logCrmEvent(
            updatedByUserId,
            'OFFER_SHARED',
            saved.id,
            saved.leadId,
            oldStatus,
            NegotiationStatus.OFFER_SHARED
        );

        return saved;
    }

    async acceptOffer(id: string, updatedByUserId?: string): Promise<Negotiation> {
        const negotiation = await this.negotiationRepo.findById(id);
        if (!negotiation) {
            throw new NotFoundException(`Negotiation with ID ${id} not found`);
        }

        if (
            negotiation.status !== NegotiationStatus.OFFER_SHARED &&
            negotiation.status !== NegotiationStatus.CUSTOMER_REVIEW
        ) {
            throw new BadRequestException(`Only OFFER_SHARED or CUSTOMER_REVIEW negotiations can be accepted`);
        }

        const oldStatus = negotiation.status;
        negotiation.status = NegotiationStatus.ACCEPTED;
        negotiation.updatedBy = updatedByUserId;
        const saved = await this.negotiationRepo.save(negotiation);

        await this.logCrmEvent(
            updatedByUserId,
            'OFFER_ACCEPTED',
            saved.id,
            saved.leadId,
            oldStatus,
            NegotiationStatus.ACCEPTED
        );

        return saved;
    }

    async rejectOffer(id: string, updatedByUserId?: string): Promise<Negotiation> {
        const negotiation = await this.negotiationRepo.findById(id);
        if (!negotiation) {
            throw new NotFoundException(`Negotiation with ID ${id} not found`);
        }

        if (
            negotiation.status !== NegotiationStatus.OFFER_SHARED &&
            negotiation.status !== NegotiationStatus.CUSTOMER_REVIEW
        ) {
            throw new BadRequestException(`Only OFFER_SHARED or CUSTOMER_REVIEW negotiations can be rejected`);
        }

        const oldStatus = negotiation.status;
        negotiation.status = NegotiationStatus.REJECTED;
        negotiation.updatedBy = updatedByUserId;
        const saved = await this.negotiationRepo.save(negotiation);

        await this.logCrmEvent(
            updatedByUserId,
            'OFFER_REJECTED',
            saved.id,
            saved.leadId,
            oldStatus,
            NegotiationStatus.REJECTED
        );

        return saved;
    }

    async closeNegotiation(id: string, updatedByUserId?: string): Promise<Negotiation> {
        const negotiation = await this.negotiationRepo.findById(id);
        if (!negotiation) {
            throw new NotFoundException(`Negotiation with ID ${id} not found`);
        }

        if (
            negotiation.status === NegotiationStatus.ACCEPTED ||
            negotiation.status === NegotiationStatus.REJECTED ||
            negotiation.status === NegotiationStatus.CLOSED
        ) {
            throw new BadRequestException(`Negotiation is already in terminal state (${negotiation.status})`);
        }

        const oldStatus = negotiation.status;
        negotiation.status = NegotiationStatus.CLOSED;
        negotiation.updatedBy = updatedByUserId;
        const saved = await this.negotiationRepo.save(negotiation);

        await this.logCrmEvent(
            updatedByUserId,
            'NEGOTIATION_CLOSED',
            saved.id,
            saved.leadId,
            oldStatus,
            NegotiationStatus.CLOSED
        );

        return saved;
    }

    async getNegotiation(id: string): Promise<Negotiation> {
        const negotiation = await this.negotiationRepo.findById(id);
        if (!negotiation) {
            throw new NotFoundException(`Negotiation with ID ${id} not found`);
        }
        return negotiation;
    }

    async searchNegotiations(filters: NegotiationSearchDto): Promise<{ items: Negotiation[]; total: number }> {
        return this.negotiationRepo.paginate(filters);
    }

    async getHistory(negotiationId: string): Promise<NegotiationHistory[]> {
        return this.historyRepo.find({
            where: { negotiationId },
            order: { createdAt: 'DESC' },
        });
    }

    private async logCrmEvent(
        userId: string | undefined,
        action: string,
        negotiationId: string,
        leadId: string,
        oldStatus: NegotiationStatus | null,
        newStatus: NegotiationStatus,
        metadata: Record<string, any> = {}
    ) {
        try {
            const auditEvent = {
                eventType: AuditEventType.CRM_EVENT,
                module: 'CRM',
                action,
                entityType: 'Negotiation',
                entityId: negotiationId,
                metadata: {
                    negotiationId,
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
            // Absorb errors silently to not block operation
        }
    }
}
