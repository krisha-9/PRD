import { Test, TestingModule } from '@nestjs/testing';
import { HandoverChecklistsService } from './handover-checklists.service';
import { HandoverChecklistRepository } from '../repositories/handover-checklist.repository';
import { PossessionRepository } from '../repositories/possession.repository';
import { AuditEventRepository } from '../../../core/auth/repositories/audit-event.repository';
import { DataSource } from 'typeorm';
import { HandoverChecklist } from '../entities/handover-checklist.entity';
import { Possession } from '../entities/possession.entity';
import { PossessionStatus } from '../enums/possession-status.enum';
import { BadRequestException, NotFoundException } from '@nestjs/common';

describe('HandoverChecklistsService', () => {
    let service: HandoverChecklistsService;
    let mockChecklistRepo: any;
    let mockPossessionRepo: any;
    let mockDataSource: any;

    let mockManagerFindOne: jest.Mock;
    let mockManagerSave: jest.Mock;
    let mockManagerSoftDelete: jest.Mock;

    beforeEach(async () => {
        mockChecklistRepo = {
            findByPossession: jest.fn(),
        };

        mockPossessionRepo = {
            findById: jest.fn(),
        };

        mockManagerFindOne = jest.fn();
        mockManagerSave = jest.fn();
        mockManagerSoftDelete = jest.fn();

        mockDataSource = {
            createQueryRunner: jest.fn().mockReturnValue({
                connect: jest.fn(),
                startTransaction: jest.fn(),
                commitTransaction: jest.fn(),
                rollbackTransaction: jest.fn(),
                release: jest.fn(),
                manager: {
                    findOne: mockManagerFindOne,
                    save: mockManagerSave,
                    softDelete: mockManagerSoftDelete,
                },
            }),
        };

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                HandoverChecklistsService,
                { provide: HandoverChecklistRepository, useValue: mockChecklistRepo },
                { provide: PossessionRepository, useValue: mockPossessionRepo },
                { provide: AuditEventRepository, useValue: { save: jest.fn() } },
                { provide: DataSource, useValue: mockDataSource },
            ],
        }).compile();

        service = module.get<HandoverChecklistsService>(HandoverChecklistsService);
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('createChecklistItem', () => {
        it('✓ should throw BadRequestException if possession is COMPLETED and user is not admin', async () => {
            mockPossessionRepo.findById.mockResolvedValue({ id: 'p-1', status: PossessionStatus.COMPLETED } as Possession);

            await expect(service.createChecklistItem({
                possessionId: 'p-1',
                checklistItem: 'Verify power socket',
            }, 'user-1', ['staff']))
                .rejects.toThrow(BadRequestException);
        });

        it('✓ should succeed if possession is COMPLETED and user is admin', async () => {
            mockPossessionRepo.findById.mockResolvedValue({ id: 'p-1', status: PossessionStatus.COMPLETED } as Possession);
            mockManagerSave.mockImplementation((cls, val) => Promise.resolve(val));

            const result = await service.createChecklistItem({
                possessionId: 'p-1',
                checklistItem: 'Verify power socket',
            }, 'admin-1', ['admin']);

            expect(result.checklistItem).toBe('Verify power socket');
        });
    });

    describe('updateChecklistItem', () => {
        it('✓ should update completed status and record completedBy and completedAt metadata', async () => {
            const item = {
                id: 'ch-1',
                possessionId: 'p-1',
                checklistItem: 'Verify geyser',
                completed: false,
            } as HandoverChecklist;

            mockPossessionRepo.findById.mockResolvedValue({ id: 'p-1', status: PossessionStatus.SCHEDULED } as Possession);
            mockManagerFindOne.mockResolvedValue(item);
            mockManagerSave.mockImplementation((cls, val) => Promise.resolve(val));

            const result = await service.updateChecklistItem('ch-1', {
                completed: true,
                remarks: 'Verified operating fine',
            }, 'staff-1', ['staff']);

            expect(result.completed).toBe(true);
            expect(result.completedBy).toBe('staff-1');
            expect(result.completedAt).toBeInstanceOf(Date);
            expect(result.remarks).toBe('Verified operating fine');
        });
    });
});
