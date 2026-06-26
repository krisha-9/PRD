import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '../../../core/auth/repositories/base.repository';
import { Lead } from '../entities/lead.entity';
import { LeadStatus } from '../enums/lead-status.enum';
import { LeadSource } from '../enums/lead-source.enum';
import { LeadSearchDto } from '../dto/lead-search.dto';

@Injectable()
export class LeadRepository extends BaseRepository<Lead> {
    constructor(
        @InjectRepository(Lead)
        private readonly leadRepo: Repository<Lead>,
    ) {
        super(leadRepo);
    }

    async findByLeadNumber(leadNumber: string): Promise<Lead | null> {
        return this.leadRepo.findOne({
            where: { leadNumber },
        });
    }

    async findByStatus(status: LeadStatus): Promise<Lead[]> {
        return this.leadRepo.find({
            where: { status },
        });
    }

    async findBySource(source: LeadSource): Promise<Lead[]> {
        return this.leadRepo.find({
            where: { source },
        });
    }

    async findAssignedLeads(userId: string): Promise<Lead[]> {
        return this.leadRepo.find({
            where: { assignedToUserId: userId },
        });
    }

    async changeStatus(leadId: string, status: LeadStatus): Promise<void> {
        await this.leadRepo.update(leadId, { status });
    }

    private buildSearchQuery(filters: LeadSearchDto) {
        const qb = this.getQueryBuilder('lead');

        if (filters.email) {
            qb.andWhere('lead.email = :email', { email: filters.email });
        }
        if (filters.phone) {
            qb.andWhere('lead.phone = :phone', { phone: filters.phone });
        }
        if (filters.source) {
            qb.andWhere('lead.source = :source', { source: filters.source });
        }
        if (filters.status) {
            qb.andWhere('lead.status = :status', { status: filters.status });
        }
        if (filters.assignedToUserId) {
            qb.andWhere('lead.assignedToUserId = :assignedToUserId', { assignedToUserId: filters.assignedToUserId });
        }
        if (filters.leadOwnerId) {
            qb.andWhere('lead.leadOwnerId = :leadOwnerId', { leadOwnerId: filters.leadOwnerId });
        }

        return qb;
    }

    async search(filters: LeadSearchDto): Promise<Lead[]> {
        const qb = this.buildSearchQuery(filters);
        return qb.getMany();
    }

    async paginate(filters: LeadSearchDto): Promise<{ items: Lead[]; total: number }> {
        const qb = this.buildSearchQuery(filters);
        const page = filters.page ?? 1;
        const limit = filters.limit ?? 10;
        const skip = (page - 1) * limit;

        qb.orderBy('lead.createdAt', 'DESC');
        qb.skip(skip).take(limit);

        const [items, total] = await qb.getManyAndCount();
        return { items, total };
    }
}
