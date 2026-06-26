import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '../../../core/auth/repositories/base.repository';
import { Negotiation } from '../entities/negotiation.entity';
import { NegotiationStatus } from '../enums/negotiation-status.enum';
import { NegotiationSearchDto } from '../dto/negotiation-search.dto';

@Injectable()
export class NegotiationRepository extends BaseRepository<Negotiation> {
    constructor(
        @InjectRepository(Negotiation)
        private readonly negotiationRepo: Repository<Negotiation>,
    ) {
        super(negotiationRepo);
    }

    async findByLead(leadId: string): Promise<Negotiation[]> {
        return this.negotiationRepo.find({
            where: { leadId },
            order: { createdAt: 'DESC' },
        });
    }

    async findOpenNegotiations(): Promise<Negotiation[]> {
        return this.negotiationRepo.find({
            where: [
                { status: NegotiationStatus.OPEN },
                { status: NegotiationStatus.IN_PROGRESS },
            ],
            order: { createdAt: 'DESC' },
        });
    }

    async findAcceptedNegotiations(): Promise<Negotiation[]> {
        return this.negotiationRepo.find({
            where: { status: NegotiationStatus.ACCEPTED },
            order: { createdAt: 'DESC' },
        });
    }

    private buildSearchQuery(filters: NegotiationSearchDto) {
        const qb = this.getQueryBuilder('negotiation');

        if (filters.leadId) {
            qb.andWhere('negotiation.leadId = :leadId', { leadId: filters.leadId });
        }
        if (filters.assignedUserId) {
            qb.andWhere('negotiation.assignedUserId = :assignedUserId', { assignedUserId: filters.assignedUserId });
        }
        if (filters.status) {
            qb.andWhere('negotiation.status = :status', { status: filters.status });
        }

        return qb;
    }

    async search(filters: NegotiationSearchDto): Promise<Negotiation[]> {
        const qb = this.buildSearchQuery(filters);
        return qb.getMany();
    }

    async paginate(filters: NegotiationSearchDto): Promise<{ items: Negotiation[]; total: number }> {
        const qb = this.buildSearchQuery(filters);
        const page = filters.page ?? 1;
        const limit = filters.limit ?? 10;
        const skip = (page - 1) * limit;

        qb.orderBy('negotiation.createdAt', 'DESC');
        qb.skip(skip).take(limit);

        const [items, total] = await qb.getManyAndCount();
        return { items, total };
    }
}
