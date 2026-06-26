import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '../../../core/auth/repositories/base.repository';
import { FollowUp } from '../entities/follow-up.entity';
import { FollowUpStatus } from '../enums/follow-up-status.enum';
import { FollowUpSearchDto } from '../dto/follow-up-search.dto';

@Injectable()
export class FollowUpRepository extends BaseRepository<FollowUp> {
    constructor(
        @InjectRepository(FollowUp)
        private readonly followUpRepo: Repository<FollowUp>,
    ) {
        super(followUpRepo);
    }

    async findByLead(leadId: string): Promise<FollowUp[]> {
        return this.followUpRepo.find({
            where: { leadId },
        });
    }

    async findByAssignedUser(userId: string): Promise<FollowUp[]> {
        return this.followUpRepo.find({
            where: { assignedUserId: userId },
        });
    }

    async findPending(): Promise<FollowUp[]> {
        return this.followUpRepo.find({
            where: { status: FollowUpStatus.PENDING },
        });
    }

    async findCompleted(): Promise<FollowUp[]> {
        return this.followUpRepo.find({
            where: { status: FollowUpStatus.COMPLETED },
        });
    }

    async findMissed(): Promise<FollowUp[]> {
        return this.followUpRepo.find({
            where: { status: FollowUpStatus.MISSED },
        });
    }

    private buildSearchQuery(filters: FollowUpSearchDto) {
        const qb = this.getQueryBuilder('followUp');

        if (filters.leadId) {
            qb.andWhere('followUp.leadId = :leadId', { leadId: filters.leadId });
        }
        if (filters.assignedUserId) {
            qb.andWhere('followUp.assignedUserId = :assignedUserId', { assignedUserId: filters.assignedUserId });
        }
        if (filters.status) {
            qb.andWhere('followUp.status = :status', { status: filters.status });
        }
        if (filters.followUpType) {
            qb.andWhere('followUp.followUpType = :followUpType', { followUpType: filters.followUpType });
        }

        return qb;
    }

    async search(filters: FollowUpSearchDto): Promise<FollowUp[]> {
        const qb = this.buildSearchQuery(filters);
        return qb.getMany();
    }

    async paginate(filters: FollowUpSearchDto): Promise<{ items: FollowUp[]; total: number }> {
        const qb = this.buildSearchQuery(filters);
        const page = filters.page ?? 1;
        const limit = filters.limit ?? 10;
        const skip = (page - 1) * limit;

        qb.orderBy('followUp.createdAt', 'DESC');
        qb.skip(skip).take(limit);

        const [items, total] = await qb.getManyAndCount();
        return { items, total };
    }
}
