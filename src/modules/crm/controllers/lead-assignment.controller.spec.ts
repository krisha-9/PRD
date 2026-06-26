import { Test, TestingModule } from '@nestjs/testing';
import { LeadAssignmentController } from './lead-assignment.controller';
import { LeadAssignmentService } from '../services/lead-assignment.service';
import { LeadAssignment } from '../entities/lead-assignment.entity';
import { Request } from 'express';
import { JwtAuthGuard } from '../../../core/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../../core/auth/guards/permissions.guard';

describe('LeadAssignmentController', () => {
    let controller: LeadAssignmentController;
    let mockAssignmentService: any;

    beforeEach(async () => {
        mockAssignmentService = {
            assignLead: jest.fn(),
            reassignLead: jest.fn(),
            assignRoundRobin: jest.fn(),
            assignToTeam: jest.fn(),
            getAssignmentHistory: jest.fn(),
            getAssignmentMetrics: jest.fn(),
        };

        const module: TestingModule = await Test.createTestingModule({
            controllers: [LeadAssignmentController],
            providers: [
                { provide: LeadAssignmentService, useValue: mockAssignmentService },
            ],
        })
        .overrideGuard(JwtAuthGuard)
        .useValue({ canActivate: () => true })
        .overrideGuard(PermissionsGuard)
        .useValue({ canActivate: () => true })
        .compile();

        controller = module.get<LeadAssignmentController>(LeadAssignmentController);
    });

    const mockRequest = {
        user: {
            sub: 'user-uuid',
        },
    } as unknown as Request;

    it('should be defined', () => {
        expect(controller).toBeDefined();
    });

    it('✓ assignLead', async () => {
        const mockLa = { id: 'la-1' } as LeadAssignment;
        mockAssignmentService.assignLead.mockResolvedValue(mockLa);

        const result = await controller.assignLead('lead-id', 'agent-id', 'reasonText', mockRequest);

        expect(mockAssignmentService.assignLead).toHaveBeenCalledWith('lead-id', 'agent-id', 'user-uuid', 'reasonText');
        expect(result).toEqual(mockLa);
    });

    it('✓ reassignLead', async () => {
        const mockLa = { id: 'la-1' } as LeadAssignment;
        mockAssignmentService.reassignLead.mockResolvedValue(mockLa);

        const result = await controller.reassignLead('lead-id', 'agent-id', 'reasonText', mockRequest);

        expect(mockAssignmentService.reassignLead).toHaveBeenCalledWith('lead-id', 'agent-id', 'user-uuid', 'reasonText');
        expect(result).toEqual(mockLa);
    });

    it('✓ assignRoundRobin', async () => {
        mockAssignmentService.assignRoundRobin.mockResolvedValue('agent-id');

        const result = await controller.assignRoundRobin('lead-id', 'team-id', mockRequest);

        expect(mockAssignmentService.assignRoundRobin).toHaveBeenCalledWith('lead-id', 'team-id', 'user-uuid');
        expect(result).toEqual({ assignedUserId: 'agent-id' });
    });

    it('✓ assignToTeam', async () => {
        mockAssignmentService.assignToTeam.mockResolvedValue(undefined);

        await controller.assignToTeam('lead-id', 'team-id', mockRequest);

        expect(mockAssignmentService.assignToTeam).toHaveBeenCalledWith('lead-id', 'team-id', 'user-uuid');
    });

    it('✓ getAssignmentHistory', async () => {
        mockAssignmentService.getAssignmentHistory.mockResolvedValue([]);

        const result = await controller.getAssignmentHistory('lead-id');

        expect(mockAssignmentService.getAssignmentHistory).toHaveBeenCalledWith('lead-id');
        expect(result).toEqual([]);
    });

    it('✓ getAssignmentMetrics', async () => {
        mockAssignmentService.getAssignmentMetrics.mockResolvedValue({ stats: 1 });

        const result = await controller.getAssignmentMetrics();

        expect(mockAssignmentService.getAssignmentMetrics).toHaveBeenCalled();
        expect(result).toEqual({ stats: 1 });
    });
});
