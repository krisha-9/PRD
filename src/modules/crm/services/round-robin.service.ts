import { Injectable, NotFoundException } from '@nestjs/common';
import { TeamMemberRepository } from '../repositories/team-member.repository';
import { LeadAssignmentRepository } from '../repositories/lead-assignment.repository';
import { LeadRepository } from '../repositories/lead.repository';
import { AuditEventRepository } from '../../../core/auth/repositories/audit-event.repository';
import { AuditEventType } from '../../../core/auth/enums/audit-event-type.enum';
import { LeadAssignment } from '../entities/lead-assignment.entity';
import { AssignmentType } from '../enums/assignment-type.enum';
import { LeadStatus } from '../enums/lead-status.enum';

@Injectable()
export class RoundRobinService {
    constructor(
        private readonly teamMemberRepo: TeamMemberRepository,
        private readonly leadAssignmentRepo: LeadAssignmentRepository,
        private readonly leadRepo: LeadRepository,
        private readonly auditEventRepo: AuditEventRepository
    ) {}

    /**
     * Executes round robin assignment for a lead within a team.
     */
    async assignNextLead(leadId: string, teamId: string, assignedByUserId?: string): Promise<string> {
        const candidateUserId = await this.teamMemberRepo.findNextRoundRobinCandidate(teamId);
        if (!candidateUserId) {
            throw new NotFoundException(`No active team members available in team ${teamId}`);
        }

        const lead = await this.leadRepo.findById(leadId);
        if (!lead) {
            throw new NotFoundException(`Lead with ID ${leadId} not found`);
        }

        const previousAssignedUserId = lead.assignedToUserId;
        const now = new Date();

        // 1. Update Lead properties
        lead.assignedToUserId = candidateUserId;
        lead.assignedAt = now;
        lead.assignedBy = assignedByUserId;
        if (lead.status === LeadStatus.NEW) {
            lead.status = LeadStatus.ASSIGNED;
        }
        await this.leadRepo.save(lead);

        // 2. Persist LeadAssignment history row
        const leadAssignment = new LeadAssignment();
        leadAssignment.leadId = leadId;
        leadAssignment.assignedToUserId = candidateUserId;
        leadAssignment.assignedByUserId = assignedByUserId || candidateUserId;
        leadAssignment.assignmentType = AssignmentType.ROUND_ROBIN;
        leadAssignment.teamId = teamId;
        leadAssignment.previousAssignedUserId = previousAssignedUserId;
        leadAssignment.assignedAt = now;
        await this.leadAssignmentRepo.save(leadAssignment);

        // 3. Log CRM_EVENT audit log
        try {
            const auditEvent = {
                eventType: AuditEventType.CRM_EVENT,
                module: 'CRM',
                action: 'LEAD_ROUND_ROBIN_ASSIGNED',
                entityType: 'Lead',
                entityId: leadId,
                metadata: {
                    leadId,
                    previousUser: previousAssignedUserId || null,
                    newUser: candidateUserId,
                    teamId,
                    assignmentType: AssignmentType.ROUND_ROBIN,
                    timestamp: now.toISOString(),
                },
                userId: assignedByUserId,
            };
            await this.auditEventRepo.save(auditEvent as any);
        } catch (err) {
            // Ignore audit logging errors to prevent breaking core logic
        }

        return candidateUserId;
    }
}
