import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException, ConflictException } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { WorkOrdersService } from './work-orders.service';
import { WorkOrderRepository } from '../repositories/work-order.repository';
import { WorkOrderItemRepository } from '../repositories/work-order-item.repository';
import { ContractRepository } from '../repositories/contract.repository';
import { VendorRepository } from '../repositories/vendor.repository';
import { ConstructionProjectMilestoneRepository } from '../../construction/repositories/construction-project-milestone.repository';
import { ApprovalRuleRepository } from '../repositories/approval-rule.repository';
import { ContractorAuditRecordRepository } from '../repositories/contractor-audit-record.repository';
import { AuditEventRepository } from '../../../core/auth/repositories/audit-event.repository';
import { ContractorEventPublisher } from './contractor-event.publisher';
import { WorkOrder } from '../entities/work-order.entity';
import { WorkOrderItem } from '../entities/work-order-item.entity';
import { ContractorContract } from '../entities/contractor-contract.entity';
import { Vendor } from '../../finance/entities/vendor.entity';
import { ConstructionProjectMilestone } from '../../construction/entities/construction-project-milestone.entity';
import { ApprovalRule } from '../entities/approval-rule.entity';
import { UserRole } from '../../../core/auth/entities/user-role.entity';
import { Role } from '../../../core/auth/entities/role.entity';
import { WorkOrderStatus } from '../../finance/enums/work-order-status.enum';
import { ContractStatus } from '../../finance/enums/contract-status.enum';
import { VendorStatus } from '../../finance/enums/vendor-status.enum';
import { ComplianceStatus } from '../../finance/enums/compliance-status.enum';
import { MilestoneStatus } from '../../construction/enums/milestone-status.enum';
import { CreateWorkOrderDto } from '../dto/create-work-order.dto';
import { UpdateWorkOrderDto } from '../dto/update-work-order.dto';

describe('WorkOrdersService', () => {
    let service: WorkOrdersService;
    let mockWorkOrderRepo: any;
    let mockItemRepo: any;
    let mockContractRepo: any;
    let mockVendorRepo: any;
    let mockMilestoneRepo: any;
    let mockApprovalRuleRepo: any;
    let mockAuditRecordRepo: any;
    let mockAuditEventRepo: any;
    let mockEventPublisher: any;
    let mockDataSource: any;

    let mockManagerFindOne: jest.Mock;
    let mockManagerFind: jest.Mock;
    let mockManagerSave: jest.Mock;
    let mockManagerQuery: jest.Mock;
    let mockQueryRunner: any;

    beforeEach(async () => {
        mockWorkOrderRepo = {
            findByWorkOrderNumber: jest.fn(),
            findApprovedWorkOrders: jest.fn(),
            findInProgressWorkOrders: jest.fn(),
            findCompletedWorkOrders: jest.fn(),
            findByVendor: jest.fn(),
            findByProject: jest.fn(),
            findByMilestone: jest.fn(),
            findLatestVersion: jest.fn(),
            findById: jest.fn(),
            softDelete: jest.fn(),
            paginate: jest.fn(),
            search: jest.fn(),
            getQueryBuilder: jest.fn(),
        };

        mockItemRepo = {};

        mockContractRepo = {
            findById: jest.fn(),
        };

        mockVendorRepo = {
            findById: jest.fn(),
        };

        mockMilestoneRepo = {
            findById: jest.fn(),
        };

        mockApprovalRuleRepo = {
            findMatchingRule: jest.fn(),
        };

        mockAuditRecordRepo = {};
        mockAuditEventRepo = {};

        mockEventPublisher = {
            publish: jest.fn(),
        };

        mockManagerFindOne = jest.fn();
        mockManagerFind = jest.fn().mockResolvedValue([]);
        mockManagerSave = jest.fn().mockImplementation((cls, val) => Promise.resolve(val));
        mockManagerQuery = jest.fn().mockResolvedValue([{ val: '1' }]);

        mockQueryRunner = {
            connect: jest.fn().mockResolvedValue(undefined),
            startTransaction: jest.fn().mockResolvedValue(undefined),
            commitTransaction: jest.fn().mockResolvedValue(undefined),
            rollbackTransaction: jest.fn().mockResolvedValue(undefined),
            release: jest.fn().mockResolvedValue(undefined),
            manager: {
                findOne: mockManagerFindOne,
                find: mockManagerFind,
                save: mockManagerSave,
                query: mockManagerQuery,
                createQueryBuilder: jest.fn().mockReturnValue({
                    innerJoin: jest.fn().mockReturnThis(),
                    select: jest.fn().mockReturnThis(),
                    where: jest.fn().mockReturnThis(),
                    getRawMany: jest.fn().mockResolvedValue([{ code: 'FINANCE_DIRECTOR' }]),
                }),
            },
        };

        mockDataSource = {
            createQueryRunner: jest.fn().mockReturnValue(mockQueryRunner),
            query: jest.fn().mockResolvedValue(undefined),
            manager: {
                find: mockManagerFind,
                findOne: mockManagerFindOne,
                save: mockManagerSave,
            },
        };

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                WorkOrdersService,
                { provide: WorkOrderRepository, useValue: mockWorkOrderRepo },
                { provide: WorkOrderItemRepository, useValue: mockItemRepo },
                { provide: ContractRepository, useValue: mockContractRepo },
                { provide: VendorRepository, useValue: mockVendorRepo },
                { provide: ConstructionProjectMilestoneRepository, useValue: mockMilestoneRepo },
                { provide: ApprovalRuleRepository, useValue: mockApprovalRuleRepo },
                { provide: ContractorAuditRecordRepository, useValue: mockAuditRecordRepo },
                { provide: AuditEventRepository, useValue: mockAuditEventRepo },
                { provide: ContractorEventPublisher, useValue: mockEventPublisher },
                { provide: DataSource, useValue: mockDataSource },
            ],
        }).compile();

        service = module.get<WorkOrdersService>(WorkOrdersService);
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('onModuleInit', () => {
        it('✓ should create sequence successfully', async () => {
            await service.onModuleInit();
            expect(mockDataSource.query).toHaveBeenCalledWith(
                expect.stringContaining('CREATE SEQUENCE IF NOT EXISTS work_order_number_seq')
            );
        });
    });

    describe('createWorkOrder', () => {
        const dto: CreateWorkOrderDto = {
            projectId: 'project-1',
            milestoneId: 'milestone-1',
            vendorId: 'vendor-1',
            contractId: 'contract-1',
            scope: 'Paint structural framing',
            estimatedCost: 8000,
            startDate: '2026-07-01T00:00:00.000Z',
            endDate: '2026-07-31T00:00:00.000Z',
            items: [
                { boqItem: 'Paint base coat', quantity: 100, unitRate: 50 },
                { boqItem: 'Top coat varnish', quantity: 20, unitRate: 150 },
            ],
        };

        beforeEach(() => {
            const vendor = { id: 'vendor-1', VendorStatus: VendorStatus.ACTIVE, ComplianceStatus: ComplianceStatus.COMPLIANT } as Vendor;
            const contract = { id: 'contract-1', status: ContractStatus.ACTIVE } as ContractorContract;
            const milestone = { id: 'milestone-1', status: MilestoneStatus.IN_PROGRESS } as ConstructionProjectMilestone;

            mockManagerFindOne.mockImplementation((cls, query) => {
                if (query.where?.id === 'vendor-1') return Promise.resolve(vendor);
                if (query.where?.id === 'contract-1') return Promise.resolve(contract);
                if (query.where?.id === 'milestone-1') return Promise.resolve(milestone);
                return Promise.resolve(null);
            });
        });

        it('✓ should create work order successfully with version 1', async () => {
            mockManagerQuery.mockResolvedValueOnce([{ val: '8' }]);

            const savedWO = {
                id: 'wo-1',
                workOrderNumber: 'WO-2026-000008',
                workOrderVersion: 1,
                estimatedCost: 8000,
                status: WorkOrderStatus.DRAFT,
                vendorId: 'vendor-1',
            };
            mockManagerSave.mockResolvedValueOnce(savedWO);

            const result = await service.createWorkOrder(dto, 'user-1');

            expect(result.id).toBe('wo-1');
            expect(result.workOrderNumber).toBe('WO-2026-000008');
            expect(result.estimatedCost).toBe(8000); // 100 * 50 + 20 * 150 = 5000 + 3000 = 8000
            expect(mockQueryRunner.commitTransaction).toHaveBeenCalled();
            expect(mockEventPublisher.publish).toHaveBeenCalledWith(
                expect.objectContaining({
                    eventName: 'WorkOrderCreatedEvent',
                    entityType: 'WorkOrder',
                })
            );
        });

        it('✓ should throw ConflictException if save unique constraint fails', async () => {
            mockManagerSave.mockRejectedValueOnce(new ConflictException('Duplicate WO number'));

            await expect(service.createWorkOrder(dto, 'user-1')).rejects.toThrow(ConflictException);
            expect(mockQueryRunner.rollbackTransaction).toHaveBeenCalled();
        });

        it('✓ should reject invalid vendor statuses', async () => {
            const suspendedVendor = { id: 'vendor-1', VendorStatus: VendorStatus.SUSPENDED, ComplianceStatus: ComplianceStatus.COMPLIANT } as Vendor;
            mockManagerFindOne.mockImplementation((cls, query) => {
                if (query.where?.id === 'vendor-1') return Promise.resolve(suspendedVendor);
                return Promise.resolve(null);
            });

            await expect(service.createWorkOrder(dto, 'user-1')).rejects.toThrow(BadRequestException);
        });

        it('✓ should reject non-compliant vendors', async () => {
            const nonCompliantVendor = { id: 'vendor-1', VendorStatus: VendorStatus.ACTIVE, ComplianceStatus: ComplianceStatus.NON_COMPLIANT } as Vendor;
            mockManagerFindOne.mockImplementation((cls, query) => {
                if (query.where?.id === 'vendor-1') return Promise.resolve(nonCompliantVendor);
                return Promise.resolve(null);
            });

            await expect(service.createWorkOrder(dto, 'user-1')).rejects.toThrow(BadRequestException);
        });

        it('✓ should reject inactive contracts', async () => {
            const vendor = { id: 'vendor-1', VendorStatus: VendorStatus.ACTIVE, ComplianceStatus: ComplianceStatus.COMPLIANT } as Vendor;
            const expiredContract = { id: 'contract-1', status: ContractStatus.EXPIRED } as ContractorContract;

            mockManagerFindOne.mockImplementation((cls, query) => {
                if (query.where?.id === 'vendor-1') return Promise.resolve(vendor);
                if (query.where?.id === 'contract-1') return Promise.resolve(expiredContract);
                return Promise.resolve(null);
            });

            await expect(service.createWorkOrder(dto, 'user-1')).rejects.toThrow(BadRequestException);
        });

        it('✓ should reject completed milestones', async () => {
            const vendor = { id: 'vendor-1', VendorStatus: VendorStatus.ACTIVE, ComplianceStatus: ComplianceStatus.COMPLIANT } as Vendor;
            const contract = { id: 'contract-1', status: ContractStatus.ACTIVE } as ContractorContract;
            const completedMilestone = { id: 'milestone-1', status: MilestoneStatus.COMPLETED } as ConstructionProjectMilestone;

            mockManagerFindOne.mockImplementation((cls, query) => {
                if (query.where?.id === 'vendor-1') return Promise.resolve(vendor);
                if (query.where?.id === 'contract-1') return Promise.resolve(contract);
                if (query.where?.id === 'milestone-1') return Promise.resolve(completedMilestone);
                return Promise.resolve(null);
            });

            await expect(service.createWorkOrder(dto, 'user-1')).rejects.toThrow(BadRequestException);
        });
    });

    describe('Approval matrix validation', () => {
        it('✓ should approve work order successfully', async () => {
            const wo = { id: 'wo-1', status: WorkOrderStatus.DRAFT, estimatedCost: 120000, vendorId: 'v-1' } as WorkOrder;
            mockManagerFindOne.mockResolvedValueOnce(wo);

            mockApprovalRuleRepo.findMatchingRule.mockResolvedValue({ id: 'rule-1', approverRole: 'FINANCE_DIRECTOR' });

            const result = await service.approveWorkOrder('wo-1', 'user-1');

            expect(result.status).toBe(WorkOrderStatus.APPROVED);
            expect(result.approvedBy).toBe('user-1');
            expect(mockEventPublisher.publish).toHaveBeenCalledWith(
                expect.objectContaining({
                    eventName: 'WorkOrderApprovedEvent',
                })
            );
        });

        it('✓ should throw BadRequestException if approver unauthorized', async () => {
            const wo = { id: 'wo-1', status: WorkOrderStatus.DRAFT, estimatedCost: 120000, vendorId: 'v-1' } as WorkOrder;
            mockManagerFindOne.mockResolvedValueOnce(wo);

            mockApprovalRuleRepo.findMatchingRule.mockResolvedValue({ id: 'rule-1', approverRole: 'MANAGING_DIRECTOR' });

            // FINANCE_DIRECTOR from mock beforeEach queryBuilder
            await expect(service.approveWorkOrder('wo-1', 'user-1')).rejects.toThrow(BadRequestException);
        });
    });

    describe('Versioning logic', () => {
        const updateDto: UpdateWorkOrderDto = {
            scope: 'New updated scope description',
        };

        it('✓ should update draft in-place without versioning', async () => {
            const draftWO = {
                id: 'wo-1',
                status: WorkOrderStatus.DRAFT,
                workOrderVersion: 1,
                workOrderNumber: 'WO-1',
                estimatedCost: 1000,
            } as WorkOrder;
            mockManagerFindOne.mockResolvedValue(draftWO);

            const result = await service.updateWorkOrder('wo-1', updateDto, 'user-1');

            expect(result.scope).toBe('New updated scope description');
            expect(result.workOrderVersion).toBe(1);
            expect(mockQueryRunner.commitTransaction).toHaveBeenCalled();
        });

        it('✓ should spawn new version (N+1) when updating approved work order', async () => {
            const approvedWO = {
                id: 'wo-active',
                status: WorkOrderStatus.APPROVED,
                workOrderVersion: 1,
                workOrderNumber: 'WO-2026-000001',
                parentWorkOrderId: null,
                estimatedCost: 5000,
                vendorId: 'v-1',
            } as WorkOrder;
            mockManagerFindOne.mockResolvedValue(approvedWO);

            const result = await service.updateWorkOrder('wo-active', updateDto, 'user-1');

            // Original contract: status archived, renamed number
            expect(approvedWO.status).toBe(WorkOrderStatus.ARCHIVED);
            expect(approvedWO.workOrderNumber).toBe('WO-2026-000001-V1');

            // New contract (returned): version 2, parentWorkOrderId set to first, status draft
            expect(result.workOrderVersion).toBe(2);
            expect(result.parentWorkOrderId).toBe('wo-active');
            expect(result.status).toBe(WorkOrderStatus.DRAFT);
            expect(result.workOrderNumber).toBe('WO-2026-000001');

            expect(mockEventPublisher.publish).toHaveBeenCalledWith(
                expect.objectContaining({
                    eventName: 'WorkOrderVersionCreatedEvent',
                })
            );
        });
    });

    describe('Status workflow transitions', () => {
        it('✓ should start work order successfully', async () => {
            const wo = { id: 'wo-1', status: WorkOrderStatus.APPROVED, vendorId: 'v-1' } as WorkOrder;
            mockManagerFindOne.mockResolvedValue(wo);

            const result = await service.startWorkOrder('wo-1', 'user-1');

            expect(result.status).toBe(WorkOrderStatus.IN_PROGRESS);
            expect(mockEventPublisher.publish).toHaveBeenCalledWith(
                expect.objectContaining({
                    eventName: 'WorkOrderStartedEvent',
                })
            );
        });

        it('✓ should complete work order successfully', async () => {
            const wo = { id: 'wo-1', status: WorkOrderStatus.IN_PROGRESS, contractId: 'c-1', vendorId: 'v-1' } as WorkOrder;
            mockManagerFindOne.mockImplementation((cls, query) => {
                if (cls === WorkOrder) return Promise.resolve(wo);
                if (cls === ContractorContract) return Promise.resolve({ id: 'c-1', status: ContractStatus.ACTIVE });
                return Promise.resolve(null);
            });

            const result = await service.completeWorkOrder('wo-1', 'user-1');

            expect(result.status).toBe(WorkOrderStatus.COMPLETED);
            expect(mockEventPublisher.publish).toHaveBeenCalledWith(
                expect.objectContaining({
                    eventName: 'WorkOrderCompletedEvent',
                })
            );
        });

        it('✓ should cancel work order successfully', async () => {
            const wo = { id: 'wo-1', status: WorkOrderStatus.DRAFT, vendorId: 'v-1' } as WorkOrder;
            mockManagerFindOne.mockResolvedValue(wo);

            const result = await service.cancelWorkOrder('wo-1', 'user-1');

            expect(result.status).toBe(WorkOrderStatus.CANCELLED);
            expect(mockEventPublisher.publish).toHaveBeenCalledWith(
                expect.objectContaining({
                    eventName: 'WorkOrderCancelledEvent',
                })
            );
        });

        it('✓ should throw BadRequestException on invalid transition', async () => {
            const wo = { id: 'wo-1', status: WorkOrderStatus.DRAFT } as WorkOrder;
            mockManagerFindOne.mockResolvedValue(wo);

            await expect(service.completeWorkOrder('wo-1', 'user-1')).rejects.toThrow(BadRequestException);
        });
    });

    describe('Soft Delete draft work orders', () => {
        it('✓ should soft delete draft work order successfully', async () => {
            const wo = { id: 'wo-1', status: WorkOrderStatus.DRAFT, vendorId: 'v-1', workOrderNumber: 'WO-1' } as WorkOrder;
            mockWorkOrderRepo.findById.mockResolvedValue(wo);

            await service.deleteWorkOrder('wo-1', 'user-1');

            expect(mockWorkOrderRepo.softDelete).toHaveBeenCalledWith('wo-1');
            expect(mockEventPublisher.publish).toHaveBeenCalledWith(
                expect.objectContaining({
                    eventName: 'WorkOrderDeletedEvent',
                    entityId: 'wo-1',
                })
            );
        });

        it('✓ should reject delete on active work order', async () => {
            const wo = { id: 'wo-1', status: WorkOrderStatus.IN_PROGRESS } as WorkOrder;
            mockWorkOrderRepo.findById.mockResolvedValue(wo);

            await expect(service.deleteWorkOrder('wo-1', 'user-1')).rejects.toThrow(BadRequestException);
        });

        it('✓ should throw NotFoundException on delete if missing', async () => {
            mockWorkOrderRepo.findById.mockResolvedValue(null);

            await expect(service.deleteWorkOrder('wo-missing', 'user-1')).rejects.toThrow(NotFoundException);
        });
    });

    describe('General lookup methods', () => {
        it('✓ should findWorkOrder by ID successfully', async () => {
            const wo = { id: 'wo-1' } as WorkOrder;
            mockWorkOrderRepo.findById.mockResolvedValue(wo);

            const result = await service.findWorkOrder('wo-1');
            expect(result).toBe(wo);
        });

        it('✓ should findByWorkOrderNumber successfully', async () => {
            const wo = { id: 'wo-1', workOrderNumber: 'WO-1' } as WorkOrder;
            mockWorkOrderRepo.findByWorkOrderNumber.mockResolvedValue(wo);

            const result = await service.findByWorkOrderNumber('WO-1');
            expect(result).toBe(wo);
        });

        it('✓ should findByVendor', async () => {
            mockWorkOrderRepo.findByVendor.mockResolvedValue([]);
            const result = await service.findByVendor('v-1');
            expect(result).toBeDefined();
        });

        it('✓ should findByProject', async () => {
            mockWorkOrderRepo.findByProject.mockResolvedValue([]);
            const result = await service.findByProject('p-1');
            expect(result).toBeDefined();
        });

        it('✓ should findByContract', async () => {
            mockWorkOrderRepo.getQueryBuilder.mockReturnValue({
                andWhere: jest.fn().mockReturnThis(),
                getMany: jest.fn().mockResolvedValue([]),
            });
            const result = await service.findByContract('c-1');
            expect(result).toBeDefined();
        });

        it('✓ should findByMilestone', async () => {
            mockWorkOrderRepo.findByMilestone.mockResolvedValue([]);
            const result = await service.findByMilestone('m-1');
            expect(result).toBeDefined();
        });
    });
});
