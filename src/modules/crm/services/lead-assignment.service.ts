import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { LeadRepository } from '../repositories/lead.repository';
import { UserRepository } from '../../../core/auth/repositories/user.repository';
import { LeadAssignmentRepository } from '../repositories/lead-assignment.repository';
import { AssignmentTeamRepository } from '../repositories/assignment-team.repository';
import { TeamMemberRepository } from '../repositories/team-member.repository';
import { RoundRobinService } from './round-robin.service';
import { AuditEventRepository } from '../../../core/auth/repositories/audit-event.repository';
import { AuditEventType } from '../../../core/auth/enums/audit-event-type.enum';
import { LeadAssignment } from '../entities/lead-assignment.entity';
import { AssignmentType } from '../enums/assignment-type.enum';
import { LeadStatus } from '../enums/lead-status.enum';

@Injectable()
export class LeadAssignmentService {
    constructor(
        private readonly leadRepo: LeadRepository,
        private readonly userRepo: UserRepository,
        private readonly leadAssignmentRepo: LeadAssignmentRepository,
        private readonly assignmentTeamRepo: AssignmentTeamRepository,
        private readonly teamMemberRepo: TeamMemberRepository,
        private readonly roundRobinService: RoundRobinService,
        private readonly auditEventRepo: AuditEventRepository
    ) {}

    /**
     * Manually assigns a lead to an active user.
     */
    async assignLead(
        leadId: string,
        userId: string,
        assignedByUserId: string,
        reason?: string
    ): Promise<LeadAssignment> {
        const lead = await this.leadRepo.findById(leadId);
        if (!lead) {
            throw new NotFoundException(`Lead with ID ${leadId} not found`);
        }

        const targetUser = await this.userRepo.findById(userId);
        if (!targetUser) {
            throw new NotFoundException(`User with ID ${userId} not found`);
        }

        const previousAssignedUserId = lead.assignedToUserId;
        const now = new Date();

        // Update Lead Entity
        lead.assignedToUserId = userId;
        lead.assignedAt = now;
        lead.assignedBy = assignedByUserId;
        if (lead.status === LeadStatus.NEW) {
            lead.status = LeadStatus.ASSIGNED;
        }
        await this.leadRepo.save(lead);

        // Record Assignment History
        const assignment = new LeadAssignment();
        assignment.leadId = leadId;
        assignment.assignedToUserId = userId;
        assignment.assignedByUserId = assignedByUserId;
        assignment.assignmentType = AssignmentType.MANUAL;
        assignment.assignmentReason = reason;
        assignment.previousAssignedUserId = previousAssignedUserId;
        assignment.assignedAt = now;
        const savedAssignment = await this.leadAssignmentRepo.save(assignment);

        // Audit Event
        await this.logCrmEvent(assignedByUserId, 'LEAD_ASSIGNED', leadId, {
            leadId,
            previousUser: previousAssignedUserId || null,
            newUser: userId,
            assignmentType: AssignmentType.MANUAL,
        });

        return savedAssignment;
    }

    /**
     * Reassigns a lead to another user.
     */
    async reassignLead(
        leadId: string,
        targetUserId: string,
        reassignedByUserId: string,
        reason?: string
    ): Promise<LeadAssignment> {
        const lead = await this.leadRepo.findById(leadId);
        if (!lead) {
            throw new NotFoundException(`Lead with ID ${leadId} not found`);
        }

        const targetUser = await this.userRepo.findById(targetUserId);
        if (!targetUser) {
            throw new NotFoundException(`User with ID ${targetUserId} not found`);
        }

        const previousAssignedUserId = lead.assignedToUserId;
        const now = new Date();

        // Update Lead Entity
        lead.assignedToUserId = targetUserId;
        lead.assignedAt = now;
        lead.assignedBy = reassignedByUserId;
        if (lead.status === LeadStatus.NEW) {
            lead.status = LeadStatus.ASSIGNED;
        }
        await this.leadRepo.save(lead);

        // Record Assignment History
        const assignment = new LeadAssignment();
        assignment.leadId = leadId;
        assignment.assignedToUserId = targetUserId;
        assignment.assignedByUserId = reassignedByUserId;
        assignment.assignmentType = AssignmentType.MANUAL;
        assignment.assignmentReason = reason || 'Reassignment';
        assignment.previousAssignedUserId = previousAssignedUserId;
        assignment.assignedAt = now;
        const savedAssignment = await this.leadAssignmentRepo.save(assignment);

        // Audit Event
        await this.logCrmEvent(reassignedByUserId, 'LEAD_REASSIGNED', leadId, {
            leadId,
            previousUser: previousAssignedUserId || null,
            newUser: targetUserId,
            assignmentType: AssignmentType.MANUAL,
        });

        return savedAssignment;
    }

    /**
     * Assigns a lead to a team, executing the round robin allocation.
     */
    async assignToTeam(
        leadId: string,
        teamId: string,
        assignedByUserId: string
    ): Promise<void> {
        const lead = await this.leadRepo.findById(leadId);
        if (!lead) {
            throw new NotFoundException(`Lead with ID ${leadId} not found`);
        }

        const team = await this.assignmentTeamRepo.findById(teamId);
        if (!team || !team.isActive) {
            throw new NotFoundException(`Active Assignment Team with ID ${teamId} not found`);
        }

        const previousAssignedUserId = lead.assignedToUserId;

        // Execute Round Robin Allocation
        const assignedUserId = await this.roundRobinService.assignNextLead(leadId, teamId, assignedByUserId);

        // Log Team Assignment Audit event
        await this.logCrmEvent(assignedByUserId, 'LEAD_TEAM_ASSIGNED', leadId, {
            leadId,
            previousUser: previousAssignedUserId || null,
            newUser: assignedUserId,
            teamId,
            assignmentType: AssignmentType.TEAM,
        });
    }

    /**
     * Triggers round robin assignment directly on a team.
     */
    async assignRoundRobin(
        leadId: string,
        teamId: string,
        assignedByUserId: string
    ): Promise<string> {
        return this.roundRobinService.assignNextLead(leadId, teamId, assignedByUserId);
    }

    /**
     * Resolves assignment history for a lead.
     */
    async getAssignmentHistory(leadId: string): Promise<LeadAssignment[]> {
        const lead = await this.leadRepo.findById(leadId);
        if (!lead) {
            throw new NotFoundException(`Lead with ID ${leadId} not found`);
        }
        return this.leadAssignmentRepo.getAssignmentHistory(leadId);
    }

    /**
     * Generates assignment performance metrics.
     */
    async getAssignmentMetrics(): Promise<any> {
        // 1. Assignments Per User
        const perUser = await this.leadAssignmentRepo.getAssignmentsPerUser();

        // 2. Assignments Per Team
        const perTeamResult = await this.leadAssignmentRepo.getQueryBuilder('la')
            .select('la.teamId', 'teamId')
            .addSelect('COUNT(la.id)', 'count')
            .where('la.teamId IS NOT NULL')
            .groupBy('la.teamId')
            .getRawMany();
        const perTeam = perTeamResult.map(r => ({ teamId: r.teamId, count: parseInt(r.count, 10) }));

        // 3. Round Robin Distribution
        const roundRobinDistResult = await this.leadAssignmentRepo.getQueryBuilder('la')
            .select('la.assignedToUserId', 'userId')
            .addSelect('COUNT(la.id)', 'count')
            .where('la.assignmentType = :type', { type: AssignmentType.ROUND_ROBIN })
            .groupBy('la.assignedToUserId')
            .getRawMany();
        const roundRobinDistribution = roundRobinDistResult.map(r => ({ userId: r.userId, count: parseInt(r.count, 10) }));

        // 4. Reassignment Count
        const reassignmentCounts = await this.leadAssignmentRepo.getReassignmentCounts();
        const totalReassignments = reassignmentCounts.reduce((acc, cur) => acc + (cur.count - 1), 0);

        // 5. Average Assignment Load
        const activeMembers = await this.teamMemberRepo.findActiveMembers();
        const activeUserIds = [...new Set(activeMembers.map(m => m.userId))];

        let averageLoad = 0;
        if (activeUserIds.length > 0) {
            const activeLeadsCount = await this.leadRepo.getQueryBuilder('lead')
                .where('lead.assignedToUserId IN (:...userIds)', { userIds: activeUserIds })
                .andWhere('lead.status IN (:...statuses)', { statuses: [LeadStatus.ASSIGNED, LeadStatus.CONTACTED] })
                .getCount();
            averageLoad = activeLeadsCount / activeUserIds.length;
        }

        return {
            assignmentsPerUser: perUser,
            assignmentsPerTeam: perTeam,
            roundRobinDistribution,
            totalReassignments,
            averageAssignmentLoad: averageLoad,
        };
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
