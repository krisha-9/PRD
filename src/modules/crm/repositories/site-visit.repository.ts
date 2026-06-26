import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '../../../core/auth/repositories/base.repository';
import { SiteVisit } from '../entities/site-visit.entity';
import { SiteVisitStatus } from '../enums/site-visit-status.enum';
import { SiteVisitSearchDto } from '../dto/site-visit-search.dto';

@Injectable()
export class SiteVisitRepository extends BaseRepository<SiteVisit> {
    constructor(
        @InjectRepository(SiteVisit)
        private readonly siteVisitRepo: Repository<SiteVisit>,
    ) {
        super(siteVisitRepo);
    }

    async findByLead(leadId: string): Promise<SiteVisit[]> {
        return this.siteVisitRepo.find({
            where: { leadId },
            order: { visitDate: 'DESC' },
        });
    }

    async findByAssignedUser(userId: string): Promise<SiteVisit[]> {
        return this.siteVisitRepo.find({
            where: { assignedUserId: userId },
            order: { visitDate: 'DESC' },
        });
    }

    async findUpcomingVisits(): Promise<SiteVisit[]> {
        const now = new Date();
        const qb = this.getQueryBuilder('sv');
        qb.andWhere('sv.status IN (:...statuses)', {
            statuses: [SiteVisitStatus.SCHEDULED, SiteVisitStatus.CONFIRMED],
        });
        qb.andWhere('sv.visitDate >= :now', { now });
        qb.orderBy('sv.visitDate', 'ASC');
        return qb.getMany();
    }

    async findCompletedVisits(): Promise<SiteVisit[]> {
        return this.siteVisitRepo.find({
            where: { status: SiteVisitStatus.COMPLETED },
            order: { visitDate: 'DESC' },
        });
    }

    async findNoShows(): Promise<SiteVisit[]> {
        return this.siteVisitRepo.find({
            where: { status: SiteVisitStatus.NO_SHOW },
            order: { visitDate: 'DESC' },
        });
    }

    private buildSearchQuery(filters: SiteVisitSearchDto) {
        const qb = this.getQueryBuilder('siteVisit');

        if (filters.leadId) {
            qb.andWhere('siteVisit.leadId = :leadId', { leadId: filters.leadId });
        }
        if (filters.assignedUserId) {
            qb.andWhere('siteVisit.assignedUserId = :assignedUserId', { assignedUserId: filters.assignedUserId });
        }
        if (filters.status) {
            qb.andWhere('siteVisit.status = :status', { status: filters.status });
        }

        return qb;
    }

    async search(filters: SiteVisitSearchDto): Promise<SiteVisit[]> {
        const qb = this.buildSearchQuery(filters);
        return qb.getMany();
    }

    async paginate(filters: SiteVisitSearchDto): Promise<{ items: SiteVisit[]; total: number }> {
        const qb = this.buildSearchQuery(filters);
        const page = filters.page ?? 1;
        const limit = filters.limit ?? 10;
        const skip = (page - 1) * limit;

        qb.orderBy('siteVisit.visitDate', 'DESC');
        qb.skip(skip).take(limit);

        const [items, total] = await qb.getManyAndCount();
        return { items, total };
    }
}
