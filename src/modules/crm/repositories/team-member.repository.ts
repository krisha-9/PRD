import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '../../../core/auth/repositories/base.repository';
import { TeamMember } from '../entities/team-member.entity';
import { LeadAssignment } from '../entities/lead-assignment.entity';

@Injectable()
export class TeamMemberRepository extends BaseRepository<TeamMember> {
    constructor(
        @InjectRepository(TeamMember)
        private readonly teamMemberRepo: Repository<TeamMember>,
    ) {
        super(teamMemberRepo);
    }

    /**
     * Resolves the list of active team members for a team.
     */
    async getTeamMembers(teamId: string): Promise<TeamMember[]> {
        return this.teamMemberRepo.find({
            where: { teamId, isActive: true },
        });
    }

    /**
     * Resolves all active team members across all teams.
     */
    async findActiveMembers(): Promise<TeamMember[]> {
        return this.teamMemberRepo.find({
            where: { isActive: true },
        });
    }

    /**
     * Finds the next Round Robin candidate in a team (the least recently assigned active user).
     * Users who have never received a lead (null timestamp) are selected first.
     */
    async findNextRoundRobinCandidate(teamId: string): Promise<string | null> {
        const result = await this.repository.manager.createQueryBuilder(TeamMember, 'tm')
            .leftJoin(LeadAssignment, 'la', 'la.assignedToUserId = tm.userId')
            .select('tm.userId', 'userId')
            .addSelect('MAX(la.assignedAt)', 'lastAssignedAt')
            .where('tm.teamId = :teamId', { teamId })
            .andWhere('tm.isActive = true')
            .groupBy('tm.userId')
            .orderBy('MAX(la.assignedAt) IS NULL', 'DESC') // Prioritize nulls (never assigned)
            .addOrderBy('MAX(la.assignedAt)', 'ASC') // Then select oldest timestamp
            .limit(1)
            .getRawOne();

        return result ? result.userId : null;
    }
}
