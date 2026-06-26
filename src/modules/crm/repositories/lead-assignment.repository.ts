import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '../../../core/auth/repositories/base.repository';
import { LeadAssignment } from '../entities/lead-assignment.entity';

@Injectable()
export class LeadAssignmentRepository extends BaseRepository<LeadAssignment> {
    constructor(
        @InjectRepository(LeadAssignment)
        private readonly leadAssignmentRepo: Repository<LeadAssignment>,
    ) {
        super(leadAssignmentRepo);
    }

    /**
     * Resolves the chronological log of assignments for a lead.
     */
    async getAssignmentHistory(leadId: string): Promise<LeadAssignment[]> {
        return this.leadAssignmentRepo.find({
            where: { leadId },
            order: { createdAt: 'DESC' },
        });
    }

    /**
     * Counts assignments grouped by user IDs.
     */
    async getAssignmentsPerUser(): Promise<{ userId: string; count: number }[]> {
        const result = await this.repository.createQueryBuilder('la')
            .select('la.assignedToUserId', 'userId')
            .addSelect('COUNT(la.id)', 'count')
            .groupBy('la.assignedToUserId')
            .getRawMany();
        return result.map(r => ({ userId: r.userId, count: parseInt(r.count, 10) }));
    }

    /**
     * Finds lead IDs with multiple assignment counts.
     */
    async getReassignmentCounts(): Promise<{ leadId: string; count: number }[]> {
        const result = await this.repository.createQueryBuilder('la')
            .select('la.leadId', 'leadId')
            .addSelect('COUNT(la.id)', 'count')
            .groupBy('la.leadId')
            .having('COUNT(la.id) > 1')
            .getRawMany();
        return result.map(r => ({ leadId: r.leadId, count: parseInt(r.count, 10) }));
    }
}
