import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { QualityInspectionService } from './quality-inspection.service';
import { QualityInspectionRepository } from '../repositories/quality-inspection.repository';
import { QualityInspectionPhotoRepository } from '../repositories/quality-inspection-photo.repository';
import { WorkOrderRepository } from '../repositories/work-order.repository';
import { ContractorPerformanceRepository } from '../repositories/contractor-performance.repository';
import { ContractorAuditRecordRepository } from '../repositories/contractor-audit-record.repository';
import { AuditEventRepository } from '../../../core/auth/repositories/audit-event.repository';
import { ContractorEventPublisher } from './contractor-event.publisher';
import { QualityInspection } from '../entities/quality-inspection.entity';
import { QualityInspectionPhoto } from '../entities/quality-inspection-photo.entity';
import { WorkOrder } from '../entities/work-order.entity';
import { ContractorPerformance } from '../entities/contractor-performance.entity';
import { ContractorAuditRecord } from '../entities/contractor-audit-record.entity';
import { InspectionStatus } from '../../finance/enums/inspection-status.enum';
import { WorkOrderStatus } from '../../finance/enums/work-order-status.enum';
import { CreateInspectionDto, CreateInspectionPhotoDto } from '../dto/create-inspection.dto';

describe('QualityInspectionService', () => {
    let service: QualityInspectionService;
    let mockInspectionRepo: any;
    let mockPhotoRepo: any;
    let mockWorkOrderRepo: any;
    let mockPerformanceRepo: any;
    let mockAuditRecordRepo: any;
    let mockAuditEventRepo: any;
    let mockEventPublisher: any;
    let mockDataSource: any;

    let mockManagerFindOne: jest.Mock;
    let mockManagerFind: jest.Mock;
    let mockManagerSave: jest.Mock;
    let mockQueryRunner: any;

    beforeEach(async () => {
        mockInspectionRepo = {
            findById: jest.fn(),
            search: jest.fn(),
            paginate: jest.fn(),
            findByWorkOrder: jest.fn(),
            softDelete: jest.fn(),
        };

        mockPhotoRepo = {};

        mockWorkOrderRepo = {
            findById: jest.fn(),
        };

        mockPerformanceRepo = {};
        mockAuditRecordRepo = {};
        mockAuditEventRepo = {};

        mockEventPublisher = {
            publish: jest.fn(),
        };

        mockManagerFindOne = jest.fn();
        mockManagerFind = jest.fn().mockResolvedValue([]);
        mockManagerSave = jest.fn().mockImplementation((cls, val) => Promise.resolve(val));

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
                createQueryBuilder: jest.fn().mockReturnValue({
                    innerJoin: jest.fn().mockReturnThis(),
                    where: jest.fn().mockReturnThis(),
                    andWhere: jest.fn().mockReturnThis(),
                    getMany: jest.fn().mockResolvedValue([]),
                }),
            },
        };

        mockDataSource = {
            createQueryRunner: jest.fn().mockReturnValue(mockQueryRunner),
            manager: {
                find: mockManagerFind,
                findOne: mockManagerFindOne,
                save: mockManagerSave,
            },
        };

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                QualityInspectionService,
                { provide: QualityInspectionRepository, useValue: mockInspectionRepo },
                { provide: QualityInspectionPhotoRepository, useValue: mockPhotoRepo },
                { provide: WorkOrderRepository, useValue: mockWorkOrderRepo },
                { provide: ContractorPerformanceRepository, useValue: mockPerformanceRepo },
                { provide: ContractorAuditRecordRepository, useValue: mockAuditRecordRepo },
                { provide: AuditEventRepository, useValue: mockAuditEventRepo },
                { provide: ContractorEventPublisher, useValue: mockEventPublisher },
                { provide: DataSource, useValue: mockDataSource },
            ],
        }).compile();

        service = module.get<QualityInspectionService>(QualityInspectionService);
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('Inspection Creation', () => {
        const validPhotos: CreateInspectionPhotoDto[] = [
            {
                storageProvider: 'S3',
                bucket: 'reports',
                key: 'photo.jpg',
                checksum: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
                latitude: 45,
                longitude: 90,
                capturedAt: '2026-06-26T10:00:00Z',
            },
        ];

        const buildDto = (score = 85, photos?: CreateInspectionPhotoDto[]): CreateInspectionDto => ({
            workOrderId: 'wo-1',
            score,
            status: InspectionStatus.PENDING,
            remarks: 'Acceptable structural support framing',
            photos,
        });

        it('✓ creates inspection successfully', async () => {
            const workOrder = { id: 'wo-1', status: WorkOrderStatus.APPROVED, vendorId: 'v-1', contractId: 'c-1', projectId: 'p-1' } as WorkOrder;
            mockManagerFindOne.mockResolvedValueOnce(workOrder);

            const savedInspection = {
                id: 'inspection-1',
                workOrderId: 'wo-1',
                score: 85,
                status: InspectionStatus.PENDING,
                remarks: 'Acceptable structural support framing',
            };
            mockManagerSave.mockResolvedValueOnce(savedInspection);

            const result = await service.createInspection(buildDto(85, validPhotos), 'user-1', '127.0.0.1', 'jest-agent');

            expect(result.id).toBe('inspection-1');
            expect(mockQueryRunner.commitTransaction).toHaveBeenCalled();
            expect(mockEventPublisher.publish).toHaveBeenCalledWith(
                expect.objectContaining({
                    eventName: 'QualityInspectionCreatedEvent',
                    entityType: 'QualityInspection',
                    entityId: 'inspection-1',
                    vendorId: 'v-1',
                    workOrderId: 'wo-1',
                    userId: 'user-1',
                })
            );
        });

        it('✓ validates work order exists', async () => {
            mockManagerFindOne.mockResolvedValueOnce(null);

            await expect(service.createInspection(buildDto(), 'user-1')).rejects.toThrow(NotFoundException);
            expect(mockQueryRunner.rollbackTransaction).toHaveBeenCalled();
            expect(mockQueryRunner.release).toHaveBeenCalled();
        });

        it('✓ rejects COMPLETED work orders', async () => {
            const workOrder = { id: 'wo-1', status: WorkOrderStatus.COMPLETED } as WorkOrder;
            mockManagerFindOne.mockResolvedValueOnce(workOrder);

            await expect(service.createInspection(buildDto(), 'user-1')).rejects.toThrow(BadRequestException);
            expect(mockQueryRunner.rollbackTransaction).toHaveBeenCalled();
        });

        it('✓ rejects CANCELLED work orders', async () => {
            const workOrder = { id: 'wo-1', status: WorkOrderStatus.CANCELLED } as WorkOrder;
            mockManagerFindOne.mockResolvedValueOnce(workOrder);

            await expect(service.createInspection(buildDto(), 'user-1')).rejects.toThrow(BadRequestException);
            expect(mockQueryRunner.rollbackTransaction).toHaveBeenCalled();
        });

        it('✓ writes audit record', async () => {
            const workOrder = { id: 'wo-1', status: WorkOrderStatus.APPROVED, vendorId: 'v-1', contractId: 'c-1', projectId: 'p-1' } as WorkOrder;
            mockManagerFindOne.mockResolvedValueOnce(workOrder);

            const savedInspection = { id: 'inspection-1', score: 85, status: InspectionStatus.PENDING };
            mockManagerSave.mockResolvedValueOnce(savedInspection);

            await service.createInspection(buildDto(), 'user-1', '127.0.0.1', 'jest-agent');

            expect(mockManagerSave).toHaveBeenCalledWith(
                ContractorAuditRecord,
                expect.objectContaining({
                    entityId: 'inspection-1',
                    entityType: 'QualityInspection',
                    action: 'QUALITY_INSPECTION_CREATED',
                    userId: 'user-1',
                    ipAddress: '127.0.0.1',
                    userAgent: 'jest-agent',
                })
            );
        });

        it('✓ creates inspection with undefined status and photo coordinates falling back to defaults', async () => {
            const workOrder = { id: 'wo-1', status: WorkOrderStatus.APPROVED, vendorId: 'v-1', contractId: 'c-1', projectId: 'p-1' } as WorkOrder;
            mockManagerFindOne.mockResolvedValueOnce(workOrder);

            const savedInspection = {
                id: 'inspection-1',
                workOrderId: 'wo-1',
                score: 85,
                status: InspectionStatus.PENDING,
            };
            mockManagerSave.mockResolvedValueOnce(savedInspection);

            const testDto: CreateInspectionDto = {
                workOrderId: 'wo-1',
                score: 85,
                status: undefined as any,
                photos: [
                    {
                        storageProvider: 'S3',
                        bucket: 'reports',
                        key: 'photo.jpg',
                        checksum: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
                        capturedAt: '2026-06-26T10:00:00Z',
                    },
                ],
            };

            const result = await service.createInspection(testDto, 'user-1');
            expect(result.id).toBe('inspection-1');
            expect(mockQueryRunner.commitTransaction).toHaveBeenCalled();
        });
    });

    describe('Score Validation', () => {
        const buildDto = (score: number): CreateInspectionDto => ({
            workOrderId: 'wo-1',
            score,
            status: InspectionStatus.PENDING,
        });

        beforeEach(() => {
            const workOrder = { id: 'wo-1', status: WorkOrderStatus.APPROVED } as WorkOrder;
            mockManagerFindOne.mockResolvedValue(workOrder);
        });

        it('✓ accepts score = 0', async () => {
            const saved = { id: 'i-1', score: 0 };
            mockManagerSave.mockResolvedValueOnce(saved);
            const result = await service.createInspection(buildDto(0), 'user-1');
            expect(result.score).toBe(0);
        });

        it('✓ accepts score = 100', async () => {
            const saved = { id: 'i-1', score: 100 };
            mockManagerSave.mockResolvedValueOnce(saved);
            const result = await service.createInspection(buildDto(100), 'user-1');
            expect(result.score).toBe(100);
        });

        it('✓ rejects score < 0', async () => {
            await expect(service.createInspection(buildDto(-1), 'user-1')).rejects.toThrow(BadRequestException);
        });

        it('✓ rejects score > 100', async () => {
            await expect(service.createInspection(buildDto(101), 'user-1')).rejects.toThrow(BadRequestException);
        });

        it('✓ throws BadRequestException on invalid score', async () => {
            await expect(service.createInspection(buildDto(undefined as any), 'user-1')).rejects.toThrow(BadRequestException);
        });
    });

    describe('Approval Workflow', () => {
        let inspection: any;

        beforeEach(() => {
            inspection = {
                id: 'inspection-1',
                status: InspectionStatus.PENDING,
                score: 95,
                workOrder: { id: 'wo-1', vendorId: 'v-1', projectId: 'p-1', contractId: 'c-1', metadata: {} },
            };
            mockManagerFindOne.mockResolvedValue(inspection);
        });

        it('✓ approve inspection transitions PENDING -> PASSED', async () => {
            const result = await service.approveInspection('inspection-1', 'user-1', '127.0.0.1', 'jest-agent');

            expect(result.status).toBe(InspectionStatus.PASSED);
            expect(result.metadata!.approvedBy).toBe('user-1');
            expect(result.metadata!.approvedAt).toBeDefined();

            // Verify work order metadata is updated
            expect(mockManagerSave).toHaveBeenCalledWith(
                WorkOrder,
                expect.objectContaining({
                    metadata: expect.objectContaining({
                        qualityValidationPassed: true,
                        qualityValidationInspectionId: 'inspection-1',
                    }),
                })
            );

            expect(mockEventPublisher.publish).toHaveBeenCalledWith(
                expect.objectContaining({
                    eventName: 'InspectionPassedEvent',
                })
            );
        });

        it('✓ reject inspection transitions PENDING -> FAILED', async () => {
            const result = await service.rejectInspection('inspection-1', 'Poor layout', 'Rejection remarks', 'user-1', '127.0.0.1', 'jest-agent');

            expect(result.status).toBe(InspectionStatus.FAILED);
            expect(result.metadata!.rejectionReason).toBe('Poor layout');
            expect(result.metadata!.rejectedBy).toBe('user-1');

            expect(mockManagerSave).toHaveBeenCalledWith(
                WorkOrder,
                expect.objectContaining({
                    metadata: expect.objectContaining({
                        qualityValidationPassed: false,
                        qualityValidationRejectionReason: 'Poor layout',
                    }),
                })
            );

            expect(mockEventPublisher.publish).toHaveBeenCalledWith(
                expect.objectContaining({
                    eventName: 'InspectionFailedEvent',
                })
            );
        });

        it('✓ reject inspection falls back to existing remarks if new remarks are not provided', async () => {
            inspection.remarks = 'Existing remarks';
            inspection.status = InspectionStatus.PENDING;
            mockManagerFindOne.mockResolvedValueOnce(inspection);

            const result = await service.rejectInspection('inspection-1', 'Poor layout', undefined as any, 'user-1');
            expect(result.remarks).toBe('Existing remarks');
        });

        it('✓ mark inspection for rework transitions PENDING -> REWORK_REQUIRED', async () => {
            const result = await service.markReworkRequired('inspection-1', 'Fix drywall holes', 'user-1', '127.0.0.1', 'jest-agent');

            expect(result.status).toBe(InspectionStatus.REWORK_REQUIRED);
            expect(result.metadata!.reworkTriggeredBy).toBe('user-1');

            expect(mockManagerSave).toHaveBeenCalledWith(
                WorkOrder,
                expect.objectContaining({
                    metadata: expect.objectContaining({
                        qualityValidationPassed: false,
                        qualityValidationReworkTriggered: true,
                    }),
                })
            );

            expect(mockEventPublisher.publish).toHaveBeenCalledWith(
                expect.objectContaining({
                    eventName: 'InspectionReworkRequiredEvent',
                })
            );
        });

        it('✓ mark rework required falls back to existing remarks if new remarks are not provided', async () => {
            inspection.remarks = 'Existing remarks';
            inspection.status = InspectionStatus.PENDING;
            mockManagerFindOne.mockResolvedValueOnce(inspection);

            const result = await service.markReworkRequired('inspection-1', undefined as any, 'user-1');
            expect(result.remarks).toBe('Existing remarks');
        });

        it('✓ invalid transition rejected', async () => {
            inspection.status = InspectionStatus.PASSED;

            await expect(service.approveInspection('inspection-1', 'user-1')).rejects.toThrow(BadRequestException);
            await expect(service.rejectInspection('inspection-1', 'reason', 'remarks', 'user-1')).rejects.toThrow(BadRequestException);
            await expect(service.markReworkRequired('inspection-1', 'remarks', 'user-1')).rejects.toThrow(BadRequestException);
        });

        it('✓ approve inspection throws NotFoundException if missing', async () => {
            mockManagerFindOne.mockResolvedValueOnce(null);
            await expect(service.approveInspection('missing-id', 'user-1')).rejects.toThrow(NotFoundException);
        });

        it('✓ reject inspection throws NotFoundException if missing', async () => {
            mockManagerFindOne.mockResolvedValueOnce(null);
            await expect(service.rejectInspection('missing-id', 'reason', 'remarks', 'user-1')).rejects.toThrow(NotFoundException);
        });

        it('✓ mark rework required throws NotFoundException if missing', async () => {
            mockManagerFindOne.mockResolvedValueOnce(null);
            await expect(service.markReworkRequired('missing-id', 'remarks', 'user-1')).rejects.toThrow(NotFoundException);
        });

        it('✓ initializes workOrder.metadata if undefined in approve, reject and rework', async () => {
            // Test approve metadata init
            inspection.workOrder.metadata = null;
            await service.approveInspection('inspection-1', 'user-1');
            expect(inspection.workOrder.metadata).toBeDefined();
            expect(inspection.workOrder.metadata.qualityValidationPassed).toBe(true);

            // Test reject metadata init
            inspection.status = InspectionStatus.PENDING;
            inspection.workOrder.metadata = null;
            mockManagerFindOne.mockResolvedValueOnce(inspection);
            await service.rejectInspection('inspection-1', 'Poor layout', 'Rejection remarks', 'user-1');
            expect(inspection.workOrder.metadata).toBeDefined();
            expect(inspection.workOrder.metadata.qualityValidationPassed).toBe(false);

            // Test rework metadata init
            inspection.status = InspectionStatus.PENDING;
            inspection.workOrder.metadata = null;
            mockManagerFindOne.mockResolvedValueOnce(inspection);
            await service.markReworkRequired('inspection-1', 'Fix drywall holes', 'user-1');
            expect(inspection.workOrder.metadata).toBeDefined();
            expect(inspection.workOrder.metadata.qualityValidationReworkTriggered).toBe(true);
        });
    });

    describe('Photo Upload', () => {
        let inspection: any;
        const validPhotos = [
            {
                storageProvider: 'S3',
                bucket: 'quality-reports',
                key: 'inspections/img1.jpg',
                checksum: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
                latitude: 12.9716,
                longitude: 77.5946,
                capturedAt: '2026-07-20T10:30:00.000Z',
            },
        ];

        beforeEach(() => {
            inspection = {
                id: 'inspection-1',
                status: InspectionStatus.PENDING,
                workOrder: { vendorId: 'v-1', projectId: 'p-1', contractId: 'c-1' },
            };
            mockManagerFindOne.mockResolvedValue(inspection);
            mockManagerFind.mockResolvedValue([]);
        });

        it('✓ throws NotFoundException if inspection does not exist', async () => {
            mockManagerFindOne.mockResolvedValueOnce(null);
            await expect(service.uploadInspectionPhotos('missing-id', validPhotos, 'user-1')).rejects.toThrow(NotFoundException);
        });

        it('✓ uploads inspection photos', async () => {
            const result = await service.uploadInspectionPhotos('inspection-1', validPhotos, 'user-1', '127.0.0.1', 'jest-agent');

            expect(result.length).toBe(1);
            expect(result[0].checksumSHA256).toBe(validPhotos[0].checksum);
            expect(mockQueryRunner.commitTransaction).toHaveBeenCalled();
            expect(mockEventPublisher.publish).toHaveBeenCalledWith(
                expect.objectContaining({
                    eventName: 'InspectionPhotosUploadedEvent',
                    metadata: {
                        uploadedPhotosCount: 1,
                    },
                })
            );
        });

        it('✓ uploads photos with undefined coordinates falling back to null', async () => {
            const noCoordsPhoto = [
                {
                    storageProvider: 'S3',
                    bucket: 'quality-reports',
                    key: 'inspections/img1.jpg',
                    checksum: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
                    capturedAt: '2026-07-20T10:30:00.000Z',
                },
            ];
            inspection.latitude = null;
            inspection.longitude = null;

            const result = await service.uploadInspectionPhotos('inspection-1', noCoordsPhoto, 'user-1');
            expect(result.length).toBe(1);
            expect(result[0].latitude).toBeNull();
        });

        it('✓ validates SHA-256 checksum format', async () => {
            const invalidChecksum = [{ ...validPhotos[0], checksum: 'invalid-sha-256' }];
            await expect(service.uploadInspectionPhotos('inspection-1', invalidChecksum, 'user-1'))
                .rejects.toThrow(BadRequestException);
        });

        it('✓ validates latitude range (-90 to 90)', async () => {
            const invalidLatMax = [{ ...validPhotos[0], latitude: 90.1 }];
            await expect(service.uploadInspectionPhotos('inspection-1', invalidLatMax, 'user-1'))
                .rejects.toThrow(BadRequestException);

            const invalidLatMin = [{ ...validPhotos[0], latitude: -90.1 }];
            await expect(service.uploadInspectionPhotos('inspection-1', invalidLatMin, 'user-1'))
                .rejects.toThrow(BadRequestException);
        });

        it('✓ validates longitude range (-180 to 180)', async () => {
            const invalidLngMax = [{ ...validPhotos[0], longitude: 180.1 }];
            await expect(service.uploadInspectionPhotos('inspection-1', invalidLngMax, 'user-1'))
                .rejects.toThrow(BadRequestException);

            const invalidLngMin = [{ ...validPhotos[0], longitude: -180.1 }];
            await expect(service.uploadInspectionPhotos('inspection-1', invalidLngMin, 'user-1'))
                .rejects.toThrow(BadRequestException);
        });

        it('✓ rejects invalid checksum', async () => {
            const badChecksum = [{ ...validPhotos[0], checksum: '' }];
            await expect(service.uploadInspectionPhotos('inspection-1', badChecksum, 'user-1'))
                .rejects.toThrow(BadRequestException);
        });

        it('✓ rejects invalid storage provider and bucket metadata', async () => {
            const badStorage = [{ ...validPhotos[0], storageProvider: '' }];
            await expect(service.uploadInspectionPhotos('inspection-1', badStorage, 'user-1'))
                .rejects.toThrow(BadRequestException);

            const badBucket = [{ ...validPhotos[0], bucket: '   ' }];
            await expect(service.uploadInspectionPhotos('inspection-1', badBucket, 'user-1'))
                .rejects.toThrow(BadRequestException);

            const badKey = [{ ...validPhotos[0], key: '' }];
            await expect(service.uploadInspectionPhotos('inspection-1', badKey, 'user-1'))
                .rejects.toThrow(BadRequestException);
        });

        it('✓ rejects invalid timestamp', async () => {
            const badTime = [{ ...validPhotos[0], capturedAt: 'not-a-date' }];
            await expect(service.uploadInspectionPhotos('inspection-1', badTime, 'user-1'))
                .rejects.toThrow(BadRequestException);
        });

        it('✓ throws BadRequestException on empty photo uploads array', async () => {
            await expect(service.uploadInspectionPhotos('inspection-1', [], 'user-1'))
                .rejects.toThrow(BadRequestException);
        });
    });

    describe('Contractor Performance Recalculation', () => {
        let inspection: any;

        beforeEach(() => {
            inspection = {
                id: 'inspection-1',
                status: InspectionStatus.PENDING,
                score: 90,
                workOrder: { id: 'wo-1', vendorId: 'vendor-1', metadata: {} },
            };
            mockManagerFindOne.mockImplementation((cls, query) => {
                if (cls === QualityInspection) return Promise.resolve(inspection);
                if (cls === ContractorPerformance) return Promise.resolve(null);
                return Promise.resolve(null);
            });
        });

        it('✓ recalculates contractor performance after PASSED inspection', async () => {
            // Mock inspections: 1 passed (90 score), 1 failed (50 score)
            const mockInspectionsList = [
                { id: 'i-1', status: InspectionStatus.PASSED, score: 90 },
                { id: 'i-2', status: InspectionStatus.FAILED, score: 50 },
            ] as QualityInspection[];

            const mockQueryBuilder = mockQueryRunner.manager.createQueryBuilder();
            mockQueryBuilder.getMany.mockResolvedValueOnce(mockInspectionsList);

            const result = await service.approveInspection('inspection-1', 'user-1');

            expect(result.status).toBe(InspectionStatus.PASSED);

            // Average Quality Score = (90 + 50) / 2 = 70.00
            // Rating = 70 / 20 = 3.50
            // Fail ratio = 1 / 2 = 0.50
            // Risk = Min(100, Max(0, (100 - 70)*0.7 + 0.5*100*0.3)) = 30*0.7 + 50*0.3 = 21 + 15 = 36.00
            expect(mockManagerSave).toHaveBeenCalledWith(
                ContractorPerformance,
                expect.objectContaining({
                    vendorId: 'vendor-1',
                    qualityScore: 70,
                    overallRating: 3.5,
                    vendorRiskScore: 36,
                })
            );
        });

        it('✓ ignores PENDING inspections', async () => {
            const mockInspectionsList = [
                { id: 'i-1', status: InspectionStatus.PASSED, score: 80 },
                { id: 'i-2', status: InspectionStatus.PENDING, score: 40 }, // ignored
            ] as QualityInspection[];

            const mockQueryBuilder = mockQueryRunner.manager.createQueryBuilder();
            mockQueryBuilder.getMany.mockResolvedValueOnce(mockInspectionsList);

            await service.approveInspection('inspection-1', 'user-1');

            expect(mockManagerSave).toHaveBeenCalledWith(
                ContractorPerformance,
                expect.objectContaining({
                    qualityScore: 80,
                    overallRating: 4,
                    vendorRiskScore: 14, // (100-80)*0.7 = 14
                })
            );
        });

        it('✓ resets to defaults if no inspections are finalized', async () => {
            const mockQueryBuilder = mockQueryRunner.manager.createQueryBuilder();
            mockQueryBuilder.getMany.mockResolvedValueOnce([]);

            await service.approveInspection('inspection-1', 'user-1');

            expect(mockManagerSave).toHaveBeenCalledWith(
                ContractorPerformance,
                expect.objectContaining({
                    qualityScore: 100,
                    overallRating: 5,
                    vendorRiskScore: 0,
                })
            );
        });
    });

    describe('Soft Delete', () => {
        it('✓ deletes inspection draft', async () => {
            const inspection = { id: 'i-1', score: 80, status: InspectionStatus.PENDING, workOrder: { vendorId: 'v-1' } } as QualityInspection;
            mockManagerFindOne.mockResolvedValueOnce(inspection);
            mockInspectionRepo.softDelete.mockResolvedValueOnce(undefined);

            await service.deleteInspection('i-1', 'user-1');

            expect(mockInspectionRepo.softDelete).toHaveBeenCalledWith('i-1');
            expect(mockEventPublisher.publish).toHaveBeenCalledWith(
                expect.objectContaining({
                    eventName: 'InspectionDeletedEvent',
                    entityId: 'i-1',
                })
            );
        });

        it('✓ deleting missing inspection throws NotFoundException', async () => {
            mockManagerFindOne.mockResolvedValueOnce(null);

            await expect(service.deleteInspection('i-missing', 'user-1')).rejects.toThrow(NotFoundException);
        });

        it('✓ soft deletes inspection when workOrder or vendorId is missing', async () => {
            const inspectionNoWO = { id: 'i-1', score: 80, status: InspectionStatus.PENDING } as QualityInspection;
            mockManagerFindOne.mockResolvedValueOnce(inspectionNoWO);
            mockInspectionRepo.softDelete.mockResolvedValueOnce(undefined);

            await service.deleteInspection('i-1', 'user-1');

            expect(mockInspectionRepo.softDelete).toHaveBeenCalledWith('i-1');
        });
    });

    describe('Transactions', () => {
        it('✓ commits transaction', async () => {
            const workOrder = { id: 'wo-1', status: WorkOrderStatus.APPROVED } as WorkOrder;
            mockManagerFindOne.mockResolvedValueOnce(workOrder);

            await service.createInspection({ workOrderId: 'wo-1', score: 90, status: InspectionStatus.PENDING }, 'user-1');

            expect(mockQueryRunner.commitTransaction).toHaveBeenCalled();
            expect(mockQueryRunner.release).toHaveBeenCalled();
        });

        it('✓ rolls back transaction', async () => {
            mockManagerFindOne.mockRejectedValueOnce(new Error('DB failure'));

            await expect(service.createInspection({ workOrderId: 'wo-1', score: 90, status: InspectionStatus.PENDING }, 'user-1'))
                .rejects.toThrow('DB failure');

            expect(mockQueryRunner.rollbackTransaction).toHaveBeenCalled();
            expect(mockQueryRunner.release).toHaveBeenCalled();
        });
    });

    describe('General Lookups', () => {
        it('✓ findInspection retrieves record or throws', async () => {
            const inspection = { id: 'i-1' } as QualityInspection;
            mockInspectionRepo.findById.mockResolvedValueOnce(inspection);

            const result = await service.findInspection('i-1');
            expect(result).toBe(inspection);

            mockInspectionRepo.findById.mockResolvedValueOnce(null);
            await expect(service.findInspection('i-2')).rejects.toThrow(NotFoundException);
        });

        it('✓ search and paginate delegates to repository', async () => {
            mockInspectionRepo.search.mockResolvedValueOnce([]);
            mockInspectionRepo.paginate.mockResolvedValueOnce({ data: [], total: 0 });

            await service.search({});
            await service.paginate({});

            expect(mockInspectionRepo.search).toHaveBeenCalled();
            expect(mockInspectionRepo.paginate).toHaveBeenCalled();
        });

        it('✓ findById and findByWorkOrder retrieves records', async () => {
            const inspection = { id: 'i-1' } as QualityInspection;
            mockInspectionRepo.findById.mockResolvedValueOnce(inspection);
            mockInspectionRepo.findByWorkOrder.mockResolvedValueOnce([inspection]);

            const res1 = await service.findById('i-1');
            const res2 = await service.findByWorkOrder('wo-1');

            expect(res1).toBe(inspection);
            expect(res2).toContain(inspection);
        });
    });
});
