import { Test, TestingModule } from '@nestjs/testing';
import { LeadAssignmentService } from './lead-assignment.service';
import { LeadRepository } from '../repositories/lead.repository';
import { UserRepository } from '../../../core/auth/repositories/user.repository';
import { LeadAssignmentRepository } from '../repositories/lead-assignment.repository';
import { AssignmentTeamRepository } from '../repositories/assignment-team.repository';
import { TeamMemberRepository } from '../repositories/team-member.repository';
import { RoundRobinService } from './round-robin.service';
import { AuditEventRepository } from '../../../core/auth/repositories/audit-event.repository';
import { Lead } from '../entities/lead.entity';
import { User } from '../../../core/auth/entities/user.entity';
import { AssignmentTeam } from '../entities/assignment-team.entity';
import { LeadAssignment } from '../entities/lead-assignment.entity';
import { AssignmentType } from '../enums/assignment-type.enum';
import { LeadStatus } from '../enums/lead-status.enum';
import { NotFoundException } from '@nestjs/common';

describe('LeadAssignmentService', () => {
    let service: LeadAssignmentService;
    let mockLeadRepo: any;
    let mockUserRepo: any;
    let mockLeadAssignmentRepo: any;
    let mockAssignmentTeamRepo: any;
    let mockTeamMemberRepo: any;
    let mockRoundRobinService: any;
    let mockAuditEventRepo: any;

    beforeEach(async () => {
        mockLeadRepo = {
            findById: jest.fn(),
            save: jest.fn(),
            getQueryBuilder: jest.fn(),
        };
        mockUserRepo = {
            findById: jest.fn(),
        };
        mockLeadAssignmentRepo = {
            save: jest.fn(),
            getAssignmentHistory: jest.fn(),
            getAssignmentsPerUser: jest.fn(),
            getReassignmentCounts: jest.fn(),
            getQueryBuilder: jest.fn(),
        };
        mockAssignmentTeamRepo = {
            findById: jest.fn(),
        };
        mockTeamMemberRepo = {
            findActiveMembers: jest.fn(),
        };
        mockRoundRobinService = {
            assignNextLead: jest.fn(),
        };
        mockAuditEventRepo = {
            save: jest.fn(),
        };

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                LeadAssignmentService,
                { provide: LeadRepository, useValue: mockLeadRepo },
                { provide: UserRepository, useValue: mockUserRepo },
                { provide: LeadAssignmentRepository, useValue: mockLeadAssignmentRepo },
                { provide: AssignmentTeamRepository, useValue: mockAssignmentTeamRepo },
                { provide: TeamMemberRepository, useValue: mockTeamMemberRepo },
                { provide: RoundRobinService, useValue: mockRoundRobinService },
                { provide: AuditEventRepository, useValue: mockAuditEventRepo },
            ],
        }).compile();

        service = module.get<LeadAssignmentService>(LeadAssignmentService);
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('assignLead', () => {
        const leadId = 'lead-uuid';
        const userId = 'agent-uuid';

        it('✓ should manually assign lead to active agent', async () => {
            const mockLead = { id: leadId, leadNumber: 'LEAD-000001', assignedToUserId: undefined, status: LeadStatus.NEW } as Lead;
            const mockUser = { id: userId, email: 'agent@example.com' } as User;

            mockLeadRepo.findById.mockResolvedValue(mockLead);
            mockUserRepo.findById.mockResolvedValue(mockUser);
            mockLeadRepo.save.mockImplementation((l) => Promise.resolve(l));
            mockLeadAssignmentRepo.save.mockImplementation((la) => Promise.resolve({ id: 'la-id', ...la }));

            const result = await service.assignLead(leadId, userId, 'manager-uuid', 'Manual assign');

            expect(result.id).toBe('la-id');
            expect(mockLead.assignedToUserId).toBe(userId);
            expect(mockLead.status).toBe(LeadStatus.ASSIGNED);
            expect(mockLead.assignedBy).toBe('manager-uuid');
            expect(mockAuditEventRepo.save).toHaveBeenCalledWith(
                expect.objectContaining({
                    action: 'LEAD_ASSIGNED',
                    metadata: expect.objectContaining({
                        newUser: userId,
                        previousUser: null,
                        assignmentType: AssignmentType.MANUAL,
                    }),
                })
            );
        });

        it('✓ should throw NotFoundException if lead does not exist', async () => {
            mockLeadRepo.findById.mockResolvedValue(null);
            await expect(service.assignLead(leadId, userId, 'manager-uuid')).rejects.toThrow(NotFoundException);
        });
    });

    describe('reassignLead', () => {
        it('✓ should reassign and store previous user ID', async () => {
            const mockLead = { id: 'lead-id', assignedToUserId: 'agent-1', status: LeadStatus.ASSIGNED } as Lead;
            mockLeadRepo.findById.mockResolvedValue(mockLead);
            mockUserRepo.findById.mockResolvedValue({ id: 'agent-2' } as User);
            mockLeadRepo.save.mockImplementation((l) => Promise.resolve(l));
            mockLeadAssignmentRepo.save.mockImplementation((la) => Promise.resolve({ id: 'la-id', ...la }));

            const result = await service.reassignLead('lead-id', 'agent-2', 'manager-id', 'Reassign reason');

            expect(result.assignedToUserId).toBe('agent-2');
            expect(mockLead.assignedToUserId).toBe('agent-2');
            expect(mockAuditEventRepo.save).toHaveBeenCalledWith(
                expect.objectContaining({
                    action: 'LEAD_REASSIGNED',
                    metadata: expect.objectContaining({
                        previousUser: 'agent-1',
                        newUser: 'agent-2',
                    }),
                })
            );
        });
    });

    describe('assignToTeam', () => {
        it('✓ should call round robin assign next lead on team route', async () => {
            const mockLead = { id: 'lead-id', assignedToUserId: undefined } as Lead;
            mockLeadRepo.findById.mockResolvedValue(mockLead);
            mockAssignmentTeamRepo.findById.mockResolvedValue({ id: 'team-id', isActive: true } as AssignmentTeam);
            mockRoundRobinService.assignNextLead.mockResolvedValue('agent-1');

            await service.assignToTeam('lead-id', 'team-id', 'manager-id');

            expect(mockRoundRobinService.assignNextLead).toHaveBeenCalledWith('lead-id', 'team-id', 'manager-id');
            expect(mockAuditEventRepo.save).toHaveBeenCalledWith(
                expect.objectContaining({
                    action: 'LEAD_TEAM_ASSIGNED',
                    metadata: expect.objectContaining({
                        teamId: 'team-id',
                        newUser: 'agent-1',
                    }),
                })
            );
        });
    });

    describe('getAssignmentHistory', () => {
        it('✓ should return lead assignment history', async () => {
            mockLeadRepo.findById.mockResolvedValue({ id: 'lead-id' } as Lead);
            mockLeadAssignmentRepo.getAssignmentHistory.mockResolvedValue([{ id: 'la-1' }] as LeadAssignment[]);

            const result = await service.getAssignmentHistory('lead-id');

            expect(result).toEqual([{ id: 'la-1' }]);
        });
    });

    describe('getAssignmentMetrics', () => {
        it('✓ should compile metrics statistics successfully', async () => {
            mockLeadAssignmentRepo.getAssignmentsPerUser.mockResolvedValue([{ userId: 'agent-1', count: 5 }]);
            mockLeadAssignmentRepo.getReassignmentCounts.mockResolvedValue([{ leadId: 'lead-1', count: 3 }]);

            const mockQueryBuilder = {
                select: jest.fn().mockReturnThis(),
                addSelect: jest.fn().mockReturnThis(),
                where: jest.fn().mockReturnThis(),
                andWhere: jest.fn().mockReturnThis(),
                groupBy: jest.fn().mockReturnThis(),
                getRawMany: jest.fn(),
                getCount: jest.fn(),
            } as any;

            mockLeadAssignmentRepo.getQueryBuilder.mockReturnValue(mockQueryBuilder);
            mockLeadRepo.getQueryBuilder.mockReturnValue(mockQueryBuilder);

            mockQueryBuilder.getRawMany
                .mockResolvedValueOnce([{ teamId: 'team-1', count: '10' }]) // Per team
                .mockResolvedValueOnce([{ userId: 'agent-1', count: '4' }]); // Round robin distribution

            mockTeamMemberRepo.findActiveMembers.mockResolvedValue([{ userId: 'agent-1' }]);
            mockQueryBuilder.getCount.mockResolvedValue(8); // Total active leads for agent-1

            const result = await service.getAssignmentMetrics();

            expect(result).toEqual({
                assignmentsPerUser: [{ userId: 'agent-1', count: 5 }],
                assignmentsPerTeam: [{ teamId: 'team-1', count: 10 }],
                roundRobinDistribution: [{ userId: 'agent-1', count: 4 }],
                totalReassignments: 2, // (count: 3) -> (count - 1) = 2
                averageAssignmentLoad: 8, // activeLeads: 8 / activeAgents: 1 = 8
            });
        });
    });
});
