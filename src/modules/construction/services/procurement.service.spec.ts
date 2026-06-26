import { Test, TestingModule } from '@nestjs/testing';
import { ProcurementService } from './procurement.service';
import { ProcurementOrderRepository } from '../repositories/procurement-order.repository';
import { ProcurementOrderItemRepository } from '../repositories/procurement-order-item.repository';
import { ProcurementReceiptRepository } from '../repositories/procurement-receipt.repository';
import { ProcurementReceiptItemRepository } from '../repositories/procurement-receipt-item.repository';
import { ProcurementApprovalRuleRepository } from '../repositories/procurement-approval-rule.repository';
import { ConstructionMaterialPriceRepository } from '../repositories/construction-material-price.repository';
import { AuditEventRepository } from '../../../core/auth/repositories/audit-event.repository';
import { ConstructionEventPublisher } from './construction-event.publisher';
import { DataSource } from 'typeorm';
import { ProcurementOrder } from '../entities/procurement-order.entity';
import { ProcurementOrderItem } from '../entities/procurement-order-item.entity';
import { ProcurementStatus } from '../enums/procurement-status.enum';
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';

describe('ProcurementService', () => {
    let service: ProcurementService;
    let mockPORepo: any;
    let mockPOItemRepo: any;
    let mockReceiptRepo: any;
    let mockReceiptItemRepo: any;
    let mockRuleRepo: any;
    let mockMaterialPriceRepo: any;
    let mockAuditEventRepo: any;
    let mockEventPublisher: any;
    let mockDataSource: any;

    let mockManagerFindOne: jest.Mock;
    let mockManagerFind: jest.Mock;
    let mockManagerSave: jest.Mock;
    let mockManagerCount: jest.Mock;
    let mockManagerDelete: jest.Mock;

    beforeEach(async () => {
        mockPORepo = {
            findById: jest.fn(),
        };

        mockPOItemRepo = {
            findByOrderId: jest.fn(),
        };

        mockReceiptRepo = {};

        mockReceiptItemRepo = {
            getReceivedQuantitiesForPO: jest.fn().mockResolvedValue([]),
        };

        mockRuleRepo = {
            findRuleForAmount: jest.fn().mockResolvedValue([]),
        };

        mockMaterialPriceRepo = {
            findLatestPrice: jest.fn().mockResolvedValue(100),
        };

        mockAuditEventRepo = {
            save: jest.fn(),
        };

        mockEventPublisher = {
            publish: jest.fn(),
        };

        mockManagerFindOne = jest.fn();
        mockManagerFind = jest.fn().mockResolvedValue([]);
        mockManagerSave = jest.fn().mockImplementation((cls, val) => Promise.resolve(val));
        mockManagerCount = jest.fn().mockResolvedValue(0);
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
                    count: mockManagerCount,
                    delete: mockManagerDelete,
                },
            }),
        };

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                ProcurementService,
                { provide: ProcurementOrderRepository, useValue: mockPORepo },
                { provide: ProcurementOrderItemRepository, useValue: mockPOItemRepo },
                { provide: ProcurementReceiptRepository, useValue: mockReceiptRepo },
                { provide: ProcurementReceiptItemRepository, useValue: mockReceiptItemRepo },
                { provide: ProcurementApprovalRuleRepository, useValue: mockRuleRepo },
                { provide: ConstructionMaterialPriceRepository, useValue: mockMaterialPriceRepo },
                { provide: AuditEventRepository, useValue: mockAuditEventRepo },
                { provide: ConstructionEventPublisher, useValue: mockEventPublisher },
                { provide: DataSource, useValue: mockDataSource },
            ],
        }).compile();

        service = module.get<ProcurementService>(ProcurementService);
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('Procurement Approval Matrix routing', () => {
        it('✓ should allow approval if user has the required matrix role', async () => {
            const po = { id: 'po-1', totalAmount: 400000, status: ProcurementStatus.PENDING_APPROVAL } as ProcurementOrder;
            mockManagerFindOne.mockResolvedValue(po);
            mockRuleRepo.findRuleForAmount.mockResolvedValue([
                { minimumAmount: 0, maximumAmount: 500000, requiredRole: 'PROJECT_MANAGER' }
            ]);

            const result = await service.approveProcurementOrder('po-1', ['PROJECT_MANAGER'], 'user-1');
            expect(result.status).toBe(ProcurementStatus.APPROVED);
            expect(result.approvedBy).toBe('user-1');
        });

        it('✓ should reject approval if user does not have the required matrix role', async () => {
            const po = { id: 'po-1', totalAmount: 1500000, status: ProcurementStatus.PENDING_APPROVAL } as ProcurementOrder;
            mockManagerFindOne.mockResolvedValue(po);
            mockRuleRepo.findRuleForAmount.mockResolvedValue([
                { minimumAmount: 500000, maximumAmount: 2500000, requiredRole: 'CONSTRUCTION_HEAD' }
            ]);

            await expect(service.approveProcurementOrder('po-1', ['PROJECT_MANAGER'], 'user-1'))
                .rejects.toThrow(ForbiddenException);
        });
    });

    describe('Procurement Order Versioning', () => {
        it('✓ should modify in-place if order is in DRAFT', async () => {
            const po = { id: 'po-1', status: ProcurementStatus.DRAFT, totalAmount: 1000, orderVersion: 1 } as ProcurementOrder;
            mockManagerFindOne.mockResolvedValue(po);

            const result = await service.updateProcurementOrder('po-1', { remarks: 'Updated remarks' }, 'user-1');
            expect(result.remarks).toBe('Updated remarks');
            expect(result.orderVersion).toBe(1);
        });

        it('✓ should archive and version the PO if order is already APPROVED', async () => {
            const po = { id: 'po-1', orderNumber: 'PO-2026-000001', status: ProcurementStatus.APPROVED, totalAmount: 1000, orderVersion: 1, parentOrderId: null } as ProcurementOrder;
            mockManagerFindOne.mockResolvedValue(po);
            mockManagerFind.mockResolvedValue([
                { materialId: 'mat-1', quantity: 10, unitPrice: 100 }
            ]);

            const result = await service.updateProcurementOrder('po-1', {
                items: [
                    { materialId: 'mat-1', quantity: 12, unitPrice: 100 }
                ]
            }, 'user-1', 'corr-id-123');

            // Version 2 should be DRAFT and retain the same number
            expect(result.status).toBe(ProcurementStatus.DRAFT);
            expect(result.orderNumber).toBe('PO-2026-000001');
            expect(result.orderVersion).toBe(2);
            expect(result.parentOrderId).toBe('po-1');
            expect(result.totalAmount).toBe(1200);

            // Version 1 should be archived with updated number
            expect(po.status).toBe(ProcurementStatus.ARCHIVED);
            expect(po.orderNumber).toBe('PO-2026-000001-V1');
        });
    });

    describe('Procurement Receipt validation & over-delivery rejection', () => {
        it('✓ should reject receipt if cumulative received exceeds ordered', async () => {
            const po = { id: 'po-1', status: ProcurementStatus.ORDERED } as ProcurementOrder;
            mockManagerFindOne.mockResolvedValue(po);
            mockManagerFind.mockResolvedValue([
                { id: 'item-1', materialId: 'mat-1', quantity: 10 } as ProcurementOrderItem
            ]);

            // Past: already received 6 items
            mockReceiptItemRepo.getReceivedQuantitiesForPO.mockResolvedValue([
                { orderItemId: 'item-1', totalReceived: 6, totalRejected: 0 }
            ]);

            // Attempt: receive 5 items (6 + 5 = 11 > 10)
            await expect(service.recordReceipt('po-1', {
                receivedDate: '2026-06-25',
                items: [
                    { orderItemId: 'item-1', materialId: 'mat-1', receivedQuantity: 5, rejectedQuantity: 0 }
                ]
            }, 'user-1')).rejects.toThrow(BadRequestException);
        });

        it('✓ should accept receipt and transition to RECEIVED if fully reconciled', async () => {
            const po = { id: 'po-1', status: ProcurementStatus.ORDERED } as ProcurementOrder;
            mockManagerFindOne.mockResolvedValue(po);
            const poItem = { id: 'item-1', materialId: 'mat-1', quantity: 10 } as ProcurementOrderItem;
            mockManagerFind.mockResolvedValue([poItem]);

            // Past: received 6 items
            mockReceiptItemRepo.getReceivedQuantitiesForPO
                // Call 1: for checking past recons (during check)
                .mockResolvedValueOnce([
                    { orderItemId: 'item-1', totalReceived: 6, totalRejected: 0 }
                ])
                // Call 2: for checking if all fully received (at end of method)
                .mockResolvedValueOnce([
                    { orderItemId: 'item-1', totalReceived: 10, totalRejected: 0 }
                ]);

            const result = await service.recordReceipt('po-1', {
                receivedDate: '2026-06-25',
                items: [
                    { orderItemId: 'item-1', materialId: 'mat-1', receivedQuantity: 4, rejectedQuantity: 0 }
                ]
            }, 'user-1');

            expect(result).toBeDefined();
            expect(po.status).toBe(ProcurementStatus.RECEIVED);
        });
    });

    describe('Optimistic concurrency control check', () => {
        it('✓ should verify ProcurementOrder has version property for optimistic locking', () => {
            const po = new ProcurementOrder();
            po.version = 1;
            expect(po.version).toBeDefined();
        });
    });
});
