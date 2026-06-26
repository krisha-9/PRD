import { Test, TestingModule } from '@nestjs/testing';
import { FollowUpsService } from './follow-ups.service';
import { FollowUpRepository } from '../repositories/follow-up.repository';
import { LeadRepository } from '../repositories/lead.repository';
import { UserRepository } from '../../../core/auth/repositories/user.repository';
import { AuditEventRepository } from '../../../core/auth/repositories/audit-event.repository';
import { FollowUpStatus } from '../enums/follow-up-status.enum';
import { FollowUpType } from '../enums/follow-up-type.enum';
import { FollowUp } from '../entities/follow-up.entity';
import { BadRequestException, NotFoundException } from '@nestjs/common';

describe('FollowUpsService', () => {
    let service: FollowUpsService;
    let mockFollowUpRepo: any;
    let mockLeadRepo: any;
    let mockUserRepo: any;
    let mockAuditEventRepo: any;

    beforeEach(async () => {
        mockFollowUpRepo = {
            findById: jest.fn(),
            save: jest.fn(),
            paginate: jest.fn(),
        };
        mockLeadRepo = {
            findById: jest.fn(),
        };
        mockUserRepo = {
            findById: jest.fn(),
        };
        mockAuditEventRepo = {
            save: jest.fn(),
        };

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                FollowUpsService,
                { provide: FollowUpRepository, useValue: mockFollowUpRepo },
                { provide: LeadRepository, useValue: mockLeadRepo },
                { provide: UserRepository, useValue: mockUserRepo },
                { provide: AuditEventRepository, useValue: mockAuditEventRepo },
            ],
        }).compile();

        service = module.get<FollowUpsService>(FollowUpsService);
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('createFollowUp', () => {
        it('✓ should create follow-up and log event', async () => {
            mockLeadRepo.findById.mockResolvedValue({ id: 'lead-1' });
            mockUserRepo.findById.mockResolvedValue({ id: 'user-1' });
            mockFollowUpRepo.save.mockImplementation((fu) => Promise.resolve({ id: 'fu-1', ...fu }));

            const dto = {
                leadId: 'lead-1',
                assignedUserId: 'user-1',
                followUpType: FollowUpType.CALL,
                scheduledAt: new Date(),
                remarks: 'Call customer',
            };

            const result = await service.createFollowUp(dto, 'creator-1');

            expect(result.id).toBe('fu-1');
            expect(result.status).toBe(FollowUpStatus.PENDING);
            expect(mockFollowUpRepo.save).toHaveBeenCalled();
            expect(mockAuditEventRepo.save).toHaveBeenCalledWith(
                expect.objectContaining({
                    action: 'FOLLOWUP_CREATED',
                    module: 'CRM',
                    entityType: 'FollowUp',
                })
            );
        });

        it('✓ should throw NotFoundException if lead not found', async () => {
            mockLeadRepo.findById.mockResolvedValue(null);

            const dto = {
                leadId: 'lead-1',
                assignedUserId: 'user-1',
                followUpType: FollowUpType.CALL,
                scheduledAt: new Date(),
            };

            await expect(service.createFollowUp(dto, 'creator-1')).rejects.toThrow(NotFoundException);
        });

        it('✓ should throw NotFoundException if user not found', async () => {
            mockLeadRepo.findById.mockResolvedValue({ id: 'lead-1' });
            mockUserRepo.findById.mockResolvedValue(null);

            const dto = {
                leadId: 'lead-1',
                assignedUserId: 'user-1',
                followUpType: FollowUpType.CALL,
                scheduledAt: new Date(),
            };

            await expect(service.createFollowUp(dto, 'creator-1')).rejects.toThrow(NotFoundException);
        });
    });

    describe('updateFollowUp', () => {
        it('✓ should update pending follow-up successfully', async () => {
            const existing = { id: 'fu-1', status: FollowUpStatus.PENDING, remarks: 'Old' } as FollowUp;
            mockFollowUpRepo.findById.mockResolvedValue(existing);
            mockFollowUpRepo.save.mockImplementation((fu) => Promise.resolve(fu));

            const result = await service.updateFollowUp('fu-1', { remarks: 'New' }, 'updater-1');

            expect(result.remarks).toBe('New');
            expect(mockAuditEventRepo.save).toHaveBeenCalledWith(
                expect.objectContaining({
                    action: 'FOLLOWUP_UPDATED',
                })
            );
        });

        it('✓ should throw BadRequestException if trying to update non-pending follow-up', async () => {
            const existing = { id: 'fu-1', status: FollowUpStatus.COMPLETED } as FollowUp;
            mockFollowUpRepo.findById.mockResolvedValue(existing);

            await expect(
                service.updateFollowUp('fu-1', { remarks: 'New' }, 'updater-1')
            ).rejects.toThrow(BadRequestException);
        });
    });

    describe('completeFollowUp', () => {
        it('✓ should complete pending follow-up with optional outcome and timestamp', async () => {
            const existing = { id: 'fu-1', leadId: 'lead-1', status: FollowUpStatus.PENDING } as FollowUp;
            mockFollowUpRepo.findById.mockResolvedValue(existing);
            mockFollowUpRepo.save.mockImplementation((fu) => Promise.resolve(fu));

            const result = await service.completeFollowUp('fu-1', 'Call Answered - Interested', 'user-1');

            expect(result.status).toBe(FollowUpStatus.COMPLETED);
            expect(result.completedAt).toBeDefined();
            expect(result.outcome).toBe('Call Answered - Interested');
            expect(mockAuditEventRepo.save).toHaveBeenCalledWith(
                expect.objectContaining({
                    action: 'FOLLOWUP_COMPLETED',
                    metadata: expect.objectContaining({
                        oldStatus: FollowUpStatus.PENDING,
                        newStatus: FollowUpStatus.COMPLETED,
                        outcome: 'Call Answered - Interested',
                    }),
                })
            );
        });

        it('✓ should throw BadRequestException if follow-up is not pending', async () => {
            const existing = { id: 'fu-1', status: FollowUpStatus.MISSED } as FollowUp;
            mockFollowUpRepo.findById.mockResolvedValue(existing);

            await expect(service.completeFollowUp('fu-1', 'outcome', 'user-1')).rejects.toThrow(BadRequestException);
        });
    });

    describe('missFollowUp', () => {
        it('✓ should transition pending follow-up to MISSED', async () => {
            const existing = { id: 'fu-1', leadId: 'lead-1', status: FollowUpStatus.PENDING } as FollowUp;
            mockFollowUpRepo.findById.mockResolvedValue(existing);
            mockFollowUpRepo.save.mockImplementation((fu) => Promise.resolve(fu));

            const result = await service.missFollowUp('fu-1', 'user-1');

            expect(result.status).toBe(FollowUpStatus.MISSED);
            expect(mockAuditEventRepo.save).toHaveBeenCalledWith(
                expect.objectContaining({
                    action: 'FOLLOWUP_MISSED',
                })
            );
        });

        it('✓ should throw BadRequestException if not pending', async () => {
            const existing = { id: 'fu-1', status: FollowUpStatus.COMPLETED } as FollowUp;
            mockFollowUpRepo.findById.mockResolvedValue(existing);

            await expect(service.missFollowUp('fu-1', 'user-1')).rejects.toThrow(BadRequestException);
        });
    });

    describe('cancelFollowUp', () => {
        it('✓ should transition pending follow-up to CANCELLED', async () => {
            const existing = { id: 'fu-1', leadId: 'lead-1', status: FollowUpStatus.PENDING } as FollowUp;
            mockFollowUpRepo.findById.mockResolvedValue(existing);
            mockFollowUpRepo.save.mockImplementation((fu) => Promise.resolve(fu));

            const result = await service.cancelFollowUp('fu-1', 'user-1');

            expect(result.status).toBe(FollowUpStatus.CANCELLED);
            expect(mockAuditEventRepo.save).toHaveBeenCalledWith(
                expect.objectContaining({
                    action: 'FOLLOWUP_CANCELLED',
                })
            );
        });

        it('✓ should throw BadRequestException if not pending', async () => {
            const existing = { id: 'fu-1', status: FollowUpStatus.RESCHEDULED } as FollowUp; // wait, rescheduled follow-up status is set back to PENDING but if it was terminal RESCHEDULED check it
            const existingCancelled = { id: 'fu-1', status: FollowUpStatus.CANCELLED } as FollowUp;
            mockFollowUpRepo.findById.mockResolvedValue(existingCancelled);

            await expect(service.cancelFollowUp('fu-1', 'user-1')).rejects.toThrow(BadRequestException);
        });
    });

    describe('rescheduleFollowUp', () => {
        it('✓ should update scheduledAt and keep status PENDING, logging FOLLOWUP_RESCHEDULED', async () => {
            const existing = { id: 'fu-1', leadId: 'lead-1', status: FollowUpStatus.PENDING } as FollowUp;
            mockFollowUpRepo.findById.mockResolvedValue(existing);
            mockFollowUpRepo.save.mockImplementation((fu) => Promise.resolve(fu));

            const newTime = new Date(Date.now() + 86400000);
            const result = await service.rescheduleFollowUp('fu-1', newTime, 'user-1');

            expect(result.status).toBe(FollowUpStatus.PENDING);
            expect(result.scheduledAt).toEqual(newTime);
            expect(mockAuditEventRepo.save).toHaveBeenCalledWith(
                expect.objectContaining({
                    action: 'FOLLOWUP_RESCHEDULED',
                    metadata: expect.objectContaining({
                        oldStatus: FollowUpStatus.PENDING,
                        newStatus: FollowUpStatus.PENDING,
                        newScheduledAt: newTime.toISOString(),
                    }),
                })
            );
        });

        it('✓ should throw BadRequestException if rescheduling a non-pending follow-up', async () => {
            const existing = { id: 'fu-1', status: FollowUpStatus.COMPLETED } as FollowUp;
            mockFollowUpRepo.findById.mockResolvedValue(existing);

            await expect(service.rescheduleFollowUp('fu-1', new Date(), 'user-1')).rejects.toThrow(BadRequestException);
        });
    });
});
