import { Test, TestingModule } from '@nestjs/testing';
import { ConstructionService } from './construction.service';
import { ConstructionProjectMilestoneRepository } from '../repositories/construction-project-milestone.repository';
import { ConstructionProgressLogRepository } from '../repositories/construction-progress-log.repository';
import { ConstructionProgressPhotoRepository } from '../repositories/construction-progress-photo.repository';
import { ConstructionCalendarRepository } from '../repositories/construction-calendar.repository';
import { MaterialConsumptionRepository } from '../repositories/material-consumption.repository';
import { AuditEventRepository } from '../../../core/auth/repositories/audit-event.repository';
import { ConstructionEventPublisher } from './construction-event.publisher';
import { DataSource } from 'typeorm';
import { ConstructionProjectMilestone } from '../entities/construction-project-milestone.entity';
import { ConstructionProgressLog } from '../entities/construction-progress-log.entity';
import { MilestoneStatus } from '../enums/milestone-status.enum';
import { DependencyType } from '../enums/dependency-type.enum';
import { ProgressApprovalStatus } from '../enums/progress-approval-status.enum';
import { BadRequestException, NotFoundException } from '@nestjs/common';

describe('ConstructionService', () => {
    let service: ConstructionService;
    let mockMilestoneRepo: any;
    let mockProgressLogRepo: any;
    let mockProgressPhotoRepo: any;
    let mockCalendarRepo: any;
    let mockConsumptionRepo: any;
    let mockAuditEventRepo: any;
    let mockEventPublisher: any;
    let mockDataSource: any;

    let mockManagerFindOne: jest.Mock;
    let mockManagerFind: jest.Mock;
    let mockManagerSave: jest.Mock;
    let mockManagerDelete: jest.Mock;

    beforeEach(async () => {
        mockMilestoneRepo = {
            getQueryBuilder: jest.fn(),
            findById: jest.fn(),
        };

        mockProgressLogRepo = {
            findById: jest.fn(),
        };

        mockProgressPhotoRepo = {};

        mockCalendarRepo = {
            findInDateRange: jest.fn(),
        };

        mockConsumptionRepo = {};

        mockAuditEventRepo = {
            save: jest.fn(),
        };

        mockEventPublisher = {
            publish: jest.fn(),
        };

        mockManagerFindOne = jest.fn();
        mockManagerFind = jest.fn().mockResolvedValue([]);
        mockManagerSave = jest.fn().mockImplementation((cls, val) => Promise.resolve(val));
        mockManagerDelete = jest.fn();

        mockDataSource = {
            createQueryRunner: jest.fn().mockReturnValue({
                connect: jest.fn(),
                startTransaction: jest.fn(),
                commitTransaction: jest.fn(),
                rollbackTransaction: jest.fn(),
                release: jest.fn(),
                manager: {
                    findOne: mockManagerFindOne,
                    find: mockManagerFind,
                    save: mockManagerSave,
                    delete: mockManagerDelete,
                },
            }),
        };

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                ConstructionService,
                { provide: ConstructionProjectMilestoneRepository, useValue: mockMilestoneRepo },
                { provide: ConstructionProgressLogRepository, useValue: mockProgressLogRepo },
                { provide: ConstructionProgressPhotoRepository, useValue: mockProgressPhotoRepo },
                { provide: ConstructionCalendarRepository, useValue: mockCalendarRepo },
                { provide: MaterialConsumptionRepository, useValue: mockConsumptionRepo },
                { provide: AuditEventRepository, useValue: mockAuditEventRepo },
                { provide: ConstructionEventPublisher, useValue: mockEventPublisher },
                { provide: DataSource, useValue: mockDataSource },
            ],
        }).compile();

        service = module.get<ConstructionService>(ConstructionService);
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('Dependency Cycles detection', () => {
        it('✓ should throw BadRequestException if a cycle is introduced', async () => {
            const milestone = { id: 'm-1', predecessorMilestoneId: null } as ConstructionProjectMilestone;
            const predecessor = { id: 'm-2', predecessorMilestoneId: 'm-1' } as ConstructionProjectMilestone; // Cycle B -> A

            mockManagerFindOne.mockImplementation((cls, query) => {
                if (query.where?.id === 'm-1') return Promise.resolve(milestone);
                if (query.where?.id === 'm-2') return Promise.resolve(predecessor);
                return Promise.resolve(null);
            });

            await expect(service.updateMilestone('m-1', { predecessorMilestoneId: 'm-2' }))
                .rejects.toThrow(BadRequestException);
        });
    });

    describe('Predecessor dependency verification', () => {
        it('✓ should reject progress recording if FINISH_TO_START predecessor is not completed', async () => {
            const milestone = { id: 'm-2', predecessorMilestoneId: 'm-1', dependencyType: DependencyType.FINISH_TO_START } as ConstructionProjectMilestone;
            const predecessor = { id: 'm-1', status: MilestoneStatus.IN_PROGRESS, actualCompletionPercentage: 50 } as ConstructionProjectMilestone;

            mockManagerFindOne.mockImplementation((cls, query) => {
                if (query.where?.id === 'm-2') return Promise.resolve(milestone);
                if (query.where?.id === 'm-1') return Promise.resolve(predecessor);
                return Promise.resolve(null);
            });

            await expect(service.recordProgressLog('m-2', { completionPercentage: 10 }, 'user-1'))
                .rejects.toThrow(BadRequestException);
        });

        it('✓ should allow progress recording if FINISH_TO_START predecessor is completed', async () => {
            const milestone = { id: 'm-2', predecessorMilestoneId: 'm-1', dependencyType: DependencyType.FINISH_TO_START } as ConstructionProjectMilestone;
            const predecessor = { id: 'm-1', status: MilestoneStatus.COMPLETED, actualCompletionPercentage: 100 } as ConstructionProjectMilestone;

            mockManagerFindOne.mockImplementation((cls, query) => {
                if (query.where?.id === 'm-2') return Promise.resolve(milestone);
                if (query.where?.id === 'm-1') return Promise.resolve(predecessor);
                if (query.where?.id === 'log-1') return Promise.resolve({ id: 'log-1', milestoneId: 'm-2', completionPercentage: 10 });
                return Promise.resolve(null);
            });

            const result = await service.recordProgressLog('m-2', { completionPercentage: 10 }, 'user-1');
            expect(result.completionPercentage).toBe(10);
        });
    });

    describe('Weighted progress aggregation recursion', () => {
        it('✓ should recursively aggregate child progress weights to parent', async () => {
            const parent = { id: 'parent-1', actualCompletionPercentage: 0, progressWeight: 1 } as ConstructionProjectMilestone;
            const child1 = { id: 'child-1', parentMilestoneId: 'parent-1', actualCompletionPercentage: 50, progressWeight: 2 } as ConstructionProjectMilestone;
            const child2 = { id: 'child-2', parentMilestoneId: 'parent-1', actualCompletionPercentage: 100, progressWeight: 1 } as ConstructionProjectMilestone;

            mockManagerFindOne.mockImplementation((cls, query) => {
                if (query.where?.id === 'parent-1') return Promise.resolve(parent);
                if (query.where?.id === 'child-1') return Promise.resolve(child1);
                if (query.where?.id === 'child-2') return Promise.resolve(child2);
                if (query.where?.id === 'log-1') return Promise.resolve({ id: 'log-1', milestoneId: 'child-1', completionPercentage: 50, approvalStatus: ProgressApprovalStatus.PENDING });
                return Promise.resolve(null);
            });

            // Mock list of children when recalculating
            mockManagerFind.mockResolvedValue([child1, child2]);

            await service.approveProgressLog('log-1', { approvalRemarks: 'Looks good' }, 'user-1');

            // Recalculated parent percentage: (50 * 2 + 100 * 1) / (2 + 1) = 200 / 3 = 66.67
            expect(parent.actualCompletionPercentage).toBeCloseTo(66.67);
            expect(parent.status).toBe(MilestoneStatus.IN_PROGRESS);
        });
    });

    describe('Transaction rollback & Event publication & Correlation ID', () => {
        it('✓ should rollback transaction on error and propagate correlation ID', async () => {
            const queryRunner = mockDataSource.createQueryRunner();
            mockManagerSave.mockRejectedValueOnce(new Error('DB Save Error'));

            await expect(service.createMilestone({
                projectId: 'p-1',
                milestoneName: 'Milestone Fail',
                startDate: '2026-06-25',
                endDate: '2026-07-25',
            }, 'user-1', 'corr-123')).rejects.toThrow('DB Save Error');

            expect(queryRunner.rollbackTransaction).toHaveBeenCalled();
            expect(queryRunner.commitTransaction).not.toHaveBeenCalled();
        });

        it('✓ should publish event on successful milestone creation', async () => {
            mockManagerSave.mockImplementation((cls, val) => Promise.resolve({ ...val, id: 'm-ok' }));

            const result = await service.createMilestone({
                projectId: 'p-ok',
                milestoneName: 'Milestone OK',
                startDate: '2026-06-25',
                endDate: '2026-07-25',
            }, 'user-ok', 'corr-ok');

            expect(result.id).toBe('m-ok');
            expect(mockEventPublisher.publish).toHaveBeenCalledWith(expect.objectContaining({
                correlationId: 'corr-ok',
                eventName: 'MilestoneCreatedEvent',
                entityId: 'm-ok',
            }));
        });
    });

    describe('Calendar working days calculation', () => {
        it('✓ should correctly count working days excluding weekends, holidays, and shutdowns', async () => {
            // Range: 2026-06-25 (Thursday) to 2026-06-30 (Tuesday)
            // Days: Thu, Fri, Sat, Sun, Mon, Tue (6 days total)
            // Sat and Sun are non-working by default (4 weekdays)
            // Let's add:
            // - Friday as a HOLIDAY (non-working)
            // - Saturday as a WORKING_SATURDAY (working)
            mockCalendarRepo.findInDateRange.mockResolvedValue([
                { date: '2026-06-26', isWorkingDay: false, type: 'HOLIDAY' },
                { date: '2026-06-27', isWorkingDay: true, type: 'WORKING_SATURDAY' },
            ]);

            const days = await service.calculateWorkingDaysBetween(new Date('2026-06-25'), new Date('2026-06-30'));
            // Thu (work=1), Fri (holiday=0), Sat (working sat=1), Sun (weekend=0), Mon (work=1), Tue (work=1) => 4 working days
            expect(days).toBe(4);
        });
    });
});
