import { Test, TestingModule } from '@nestjs/testing';
import { RoundRobinService } from './round-robin.service';
import { TeamMemberRepository } from '../repositories/team-member.repository';
import { LeadAssignmentRepository } from '../repositories/lead-assignment.repository';
import { LeadRepository } from '../repositories/lead.repository';
import { AuditEventRepository } from '../../../core/auth/repositories/audit-event.repository';
import { NotFoundException } from '@nestjs/common';
import { Lead } from '../entities/lead.entity';
import { LeadStatus } from '../enums/lead-status.enum';

describe('RoundRobinService', () => {
    let service: RoundRobinService;
    let mockTeamMemberRepo: any;
    let mockLeadAssignmentRepo: any;
    let mockLeadRepo: any;
    let mockAuditEventRepo: any;

    beforeEach(async () => {
        mockTeamMemberRepo = {
            findNextRoundRobinCandidate: jest.fn(),
        };
        mockLeadAssignmentRepo = {
            save: jest.fn(),
        };
        mockLeadRepo = {
            findById: jest.fn(),
            save: jest.fn(),
        };
        mockAuditEventRepo = {
            save: jest.fn(),
        };

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                RoundRobinService,
                { provide: TeamMemberRepository, useValue: mockTeamMemberRepo },
                { provide: LeadAssignmentRepository, useValue: mockLeadAssignmentRepo },
                { provide: LeadRepository, useValue: mockLeadRepo },
                { provide: AuditEventRepository, useValue: mockAuditEventRepo },
            ],
        }).compile();

        service = module.get<RoundRobinService>(RoundRobinService);
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('assignNextLead', () => {
        const leadId = 'lead-uuid';
        const teamId = 'team-uuid';

        it('✓ should assign lead to the next candidate and log audit events', async () => {
            const nextCandidate = 'agent-uuid-1';
            mockTeamMemberRepo.findNextRoundRobinCandidate.mockResolvedValue(nextCandidate);

            const lead = { id: leadId, leadNumber: 'LEAD-000001', assignedToUserId: undefined, status: LeadStatus.NEW } as Lead;
            mockLeadRepo.findById.mockResolvedValue(lead);
            mockLeadRepo.save.mockImplementation((l) => Promise.resolve(l));
            mockLeadAssignmentRepo.save.mockImplementation((la) => Promise.resolve({ id: 'la-id', ...la }));

            const result = await service.assignNextLead(leadId, teamId, 'manager-uuid');

            expect(result).toBe(nextCandidate);
            expect(lead.assignedToUserId).toBe(nextCandidate);
            expect(lead.status).toBe(LeadStatus.ASSIGNED);
            expect(lead.assignedBy).toBe('manager-uuid');
            expect(mockLeadAssignmentRepo.save).toHaveBeenCalled();
            expect(mockAuditEventRepo.save).toHaveBeenCalledWith(
                expect.objectContaining({
                    action: 'LEAD_ROUND_ROBIN_ASSIGNED',
                    metadata: expect.objectContaining({
                        leadId,
                        newUser: nextCandidate,
                        teamId,
                    }),
                })
            );
        });

        it('✓ should throw NotFoundException if no active team members are available', async () => {
            mockTeamMemberRepo.findNextRoundRobinCandidate.mockResolvedValue(null);

            await expect(service.assignNextLead(leadId, teamId, 'manager-uuid')).rejects.toThrow(NotFoundException);
        });

        it('✓ should throw NotFoundException if lead does not exist', async () => {
            mockTeamMemberRepo.findNextRoundRobinCandidate.mockResolvedValue('agent-1');
            mockLeadRepo.findById.mockResolvedValue(null);

            await expect(service.assignNextLead(leadId, teamId, 'manager-uuid')).rejects.toThrow(NotFoundException);
        });
    });
});
