import { Test, TestingModule } from '@nestjs/testing';
import { FollowUpsController } from './follow-ups.controller';
import { FollowUpsService } from '../services/follow-ups.service';
import { CreateFollowUpDto } from '../dto/create-follow-up.dto';
import { UpdateFollowUpDto } from '../dto/update-follow-up.dto';
import { FollowUpSearchDto } from '../dto/follow-up-search.dto';
import { CompleteFollowUpDto } from '../dto/complete-follow-up.dto';
import { RescheduleFollowUpDto } from '../dto/reschedule-follow-up.dto';
import { FollowUpType } from '../enums/follow-up-type.enum';
import { FollowUpStatus } from '../enums/follow-up-status.enum';
import { FollowUp } from '../entities/follow-up.entity';
import { Request } from 'express';
import { JwtAuthGuard } from '../../../core/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../../core/auth/guards/permissions.guard';

describe('FollowUpsController', () => {
    let controller: FollowUpsController;
    let mockFollowUpsService: any;

    beforeEach(async () => {
        mockFollowUpsService = {
            createFollowUp: jest.fn(),
            searchFollowUps: jest.fn(),
            getFollowUp: jest.fn(),
            updateFollowUp: jest.fn(),
            completeFollowUp: jest.fn(),
            missFollowUp: jest.fn(),
            cancelFollowUp: jest.fn(),
            rescheduleFollowUp: jest.fn(),
        };

        const module: TestingModule = await Test.createTestingModule({
            controllers: [FollowUpsController],
            providers: [
                { provide: FollowUpsService, useValue: mockFollowUpsService },
            ],
        })
        .overrideGuard(JwtAuthGuard)
        .useValue({ canActivate: () => true })
        .overrideGuard(PermissionsGuard)
        .useValue({ canActivate: () => true })
        .compile();

        controller = module.get<FollowUpsController>(FollowUpsController);
    });

    const mockRequest = {
        user: {
            sub: 'user-uuid',
        },
    } as unknown as Request;

    it('should be defined', () => {
        expect(controller).toBeDefined();
    });

    it('✓ create', async () => {
        const dto: CreateFollowUpDto = {
            leadId: 'lead-uuid',
            assignedUserId: 'agent-uuid',
            followUpType: FollowUpType.CALL,
            scheduledAt: new Date(),
            remarks: 'Mock call',
        };
        const mockFollowUp = { id: 'fu-uuid', ...dto } as unknown as FollowUp;
        mockFollowUpsService.createFollowUp.mockResolvedValue(mockFollowUp);

        const result = await controller.create(dto, mockRequest);

        expect(mockFollowUpsService.createFollowUp).toHaveBeenCalledWith(dto, 'user-uuid');
        expect(result).toEqual(mockFollowUp);
    });

    it('✓ search', async () => {
        const filters: FollowUpSearchDto = { leadId: 'lead-uuid', page: 1, limit: 10 };
        mockFollowUpsService.searchFollowUps.mockResolvedValue({ items: [], total: 0 });

        const result = await controller.search(filters);

        expect(mockFollowUpsService.searchFollowUps).toHaveBeenCalledWith(filters);
        expect(result).toEqual({ items: [], total: 0 });
    });

    it('✓ getOne', async () => {
        const mockFollowUp = { id: 'fu-uuid' } as FollowUp;
        mockFollowUpsService.getFollowUp.mockResolvedValue(mockFollowUp);

        const result = await controller.getOne('fu-uuid');

        expect(mockFollowUpsService.getFollowUp).toHaveBeenCalledWith('fu-uuid');
        expect(result).toEqual(mockFollowUp);
    });

    it('✓ update', async () => {
        const dto: UpdateFollowUpDto = { remarks: 'Updated remarks' };
        const mockFollowUp = { id: 'fu-uuid', remarks: 'Updated remarks' } as FollowUp;
        mockFollowUpsService.updateFollowUp.mockResolvedValue(mockFollowUp);

        const result = await controller.update('fu-uuid', dto, mockRequest);

        expect(mockFollowUpsService.updateFollowUp).toHaveBeenCalledWith('fu-uuid', dto, 'user-uuid');
        expect(result).toEqual(mockFollowUp);
    });

    it('✓ complete', async () => {
        const dto: CompleteFollowUpDto = { outcome: 'Interested' };
        const mockFollowUp = { id: 'fu-uuid', status: FollowUpStatus.COMPLETED, outcome: 'Interested' } as FollowUp;
        mockFollowUpsService.completeFollowUp.mockResolvedValue(mockFollowUp);

        const result = await controller.complete('fu-uuid', dto, mockRequest);

        expect(mockFollowUpsService.completeFollowUp).toHaveBeenCalledWith('fu-uuid', 'Interested', 'user-uuid');
        expect(result).toEqual(mockFollowUp);
    });

    it('✓ miss', async () => {
        const mockFollowUp = { id: 'fu-uuid', status: FollowUpStatus.MISSED } as FollowUp;
        mockFollowUpsService.missFollowUp.mockResolvedValue(mockFollowUp);

        const result = await controller.miss('fu-uuid', mockRequest);

        expect(mockFollowUpsService.missFollowUp).toHaveBeenCalledWith('fu-uuid', 'user-uuid');
        expect(result).toEqual(mockFollowUp);
    });

    it('✓ cancel', async () => {
        const mockFollowUp = { id: 'fu-uuid', status: FollowUpStatus.CANCELLED } as FollowUp;
        mockFollowUpsService.cancelFollowUp.mockResolvedValue(mockFollowUp);

        const result = await controller.cancel('fu-uuid', mockRequest);

        expect(mockFollowUpsService.cancelFollowUp).toHaveBeenCalledWith('fu-uuid', 'user-uuid');
        expect(result).toEqual(mockFollowUp);
    });

    it('✓ reschedule', async () => {
        const dto: RescheduleFollowUpDto = { scheduledAt: new Date() };
        const mockFollowUp = { id: 'fu-uuid', status: FollowUpStatus.PENDING, scheduledAt: dto.scheduledAt } as FollowUp;
        mockFollowUpsService.rescheduleFollowUp.mockResolvedValue(mockFollowUp);

        const result = await controller.reschedule('fu-uuid', dto, mockRequest);

        expect(mockFollowUpsService.rescheduleFollowUp).toHaveBeenCalledWith('fu-uuid', dto.scheduledAt, 'user-uuid');
        expect(result).toEqual(mockFollowUp);
    });
});
