import { Test, TestingModule } from '@nestjs/testing';
import { ConstructionAnalyticsService } from './construction-analytics.service';
import { ConstructionKpiSnapshotRepository } from '../repositories/construction-kpi-snapshot.repository';
import { ConstructionProjectMilestoneRepository } from '../repositories/construction-project-milestone.repository';
import { ProcurementOrderRepository } from '../repositories/procurement-order.repository';
import { MaterialConsumptionRepository } from '../repositories/material-consumption.repository';
import { ConstructionMaterialPriceRepository } from '../repositories/construction-material-price.repository';
import { DataSource } from 'typeorm';
import { ConstructionKpiSnapshot } from '../entities/construction-kpi-snapshot.entity';
import { ConstructionProjectMilestone } from '../entities/construction-project-milestone.entity';
import { ProcurementOrder } from '../entities/procurement-order.entity';
import { MilestoneStatus } from '../enums/milestone-status.enum';
import { ProcurementStatus } from '../enums/procurement-status.enum';

describe('ConstructionAnalyticsService', () => {
    let service: ConstructionAnalyticsService;
    let mockKpiSnapshotRepo: any;
    let mockMilestoneRepo: any;
    let mockPORepo: any;
    let mockConsumptionRepo: any;
    let mockMaterialPriceRepo: any;
    let mockDataSource: any;

    let mockManagerFind: jest.Mock;
    let mockManagerSave: jest.Mock;

    beforeEach(async () => {
        mockKpiSnapshotRepo = {
            findLatestSnapshot: jest.fn(),
            findHistory: jest.fn(),
        };

        mockMilestoneRepo = {};
        mockPORepo = {};
        mockConsumptionRepo = {};

        mockMaterialPriceRepo = {
            findLatestPrice: jest.fn().mockResolvedValue(100),
        };

        mockManagerFind = jest.fn();
        mockManagerSave = jest.fn().mockImplementation((cls, val) => Promise.resolve(val));

        mockDataSource = {
            manager: {
                find: mockManagerFind,
                save: mockManagerSave,
            },
        };

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                ConstructionAnalyticsService,
                { provide: ConstructionKpiSnapshotRepository, useValue: mockKpiSnapshotRepo },
                { provide: ConstructionProjectMilestoneRepository, useValue: mockMilestoneRepo },
                { provide: ProcurementOrderRepository, useValue: mockPORepo },
                { provide: MaterialConsumptionRepository, useValue: mockConsumptionRepo },
                { provide: ConstructionMaterialPriceRepository, useValue: mockMaterialPriceRepo },
                { provide: DataSource, useValue: mockDataSource },
            ],
        }).compile();

        service = module.get<ConstructionAnalyticsService>(ConstructionAnalyticsService);
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('compileKPISnapshot', () => {
        it('✓ should compile and save a new KPI snapshot correctly computing EV, PV, SPI, CPI', async () => {
            const milestone1 = {
                id: 'm-1',
                projectId: 'p-1',
                parentMilestoneId: null,
                actualCompletionPercentage: 50,
                plannedCompletionPercentage: 60,
                progressWeight: 2,
                costEstimation: 100000,
                status: MilestoneStatus.IN_PROGRESS,
            } as ConstructionProjectMilestone;

            const milestone2 = {
                id: 'm-2',
                projectId: 'p-1',
                parentMilestoneId: null,
                actualCompletionPercentage: 100,
                plannedCompletionPercentage: 100,
                progressWeight: 1,
                costEstimation: 50000,
                status: MilestoneStatus.COMPLETED,
            } as ConstructionProjectMilestone;

            const po = {
                id: 'po-1',
                projectId: 'p-1',
                totalAmount: 90000,
                status: ProcurementStatus.APPROVED,
            } as ProcurementOrder;

            mockManagerFind.mockImplementation((cls, query) => {
                if (cls === ConstructionProjectMilestone) {
                    return Promise.resolve([milestone1, milestone2]);
                }
                if (cls === ProcurementOrder) {
                    return Promise.resolve([po]);
                }
                return Promise.resolve([]);
            });

            const snapshot = await service.compileKPISnapshot('p-1', '2026-06-25');

            expect(snapshot).toBeDefined();
            // Project progress: (50*2 + 100*1)/(2+1) = 200/3 = 66.67
            expect(snapshot.projectProgress).toBe(66.67);

            // EV = 0.50 * 100000 + 1.00 * 50000 = 50000 + 50000 = 100000
            // PV = 0.60 * 100000 + 1.00 * 50000 = 60000 + 50000 = 110000
            // SPI = EV / PV = 100000 / 110000 = 0.91
            expect(snapshot.spi).toBe(0.91);

            // AC = procurement spend = 90000
            // CPI = EV / AC = 100000 / 90000 = 1.11
            expect(snapshot.cpi).toBe(1.11);

            // Cost Variance = EV - AC = 100000 - 90000 = 10000
            expect(snapshot.costVariance).toBe(10000);

            expect(mockManagerSave).toHaveBeenCalledWith(ConstructionKpiSnapshot, expect.any(Object));
        });
    });

    describe('KPI Immutability', () => {
        it('✓ should never call update or edit existing snapshots, only save new ones', async () => {
            const snapshot = new ConstructionKpiSnapshot();
            snapshot.projectId = 'p-1';
            snapshot.snapshotDate = '2026-06-25';
            
            mockManagerFind.mockResolvedValue([]);
            
            await service.compileKPISnapshot('p-1', '2026-06-25');
            expect(mockManagerSave).toHaveBeenCalledTimes(1);
        });
    });
});
