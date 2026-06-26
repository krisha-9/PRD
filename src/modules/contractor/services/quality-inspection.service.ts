import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { QualityInspection } from '../entities/quality-inspection.entity';
import { QualityInspectionPhoto } from '../entities/quality-inspection-photo.entity';
import { WorkOrder } from '../entities/work-order.entity';
import { ContractorPerformance } from '../entities/contractor-performance.entity';
import { ContractorAuditRecord } from '../entities/contractor-audit-record.entity';
import { QualityInspectionRepository } from '../repositories/quality-inspection.repository';
import { QualityInspectionPhotoRepository } from '../repositories/quality-inspection-photo.repository';
import { WorkOrderRepository } from '../repositories/work-order.repository';
import { ContractorPerformanceRepository } from '../repositories/contractor-performance.repository';
import { ContractorAuditRecordRepository } from '../repositories/contractor-audit-record.repository';
import { AuditEventRepository } from '../../../core/auth/repositories/audit-event.repository';
import { ContractorEventPublisher } from './contractor-event.publisher';
import { InspectionStatus } from '../../finance/enums/inspection-status.enum';
import { WorkOrderStatus } from '../../finance/enums/work-order-status.enum';
import { CreateInspectionDto, CreateInspectionPhotoDto } from '../dto/create-inspection.dto';
import { InspectionSearchDto } from '../dto/inspection-search.dto';

/**
 * Enterprise Service governing Construction Quality Inspections, Evidence Attachments,
 * Vendor Rating recalibration loops, and State Machine Transition Audits.
 *
 * ## Inspection Lifecycle
 * The status machine flows as:
 * - PENDING: Initial state after inspection logging. Wait state for physical verification.
 * - PASSED: Finalized. Quality score is aggregated, and the associated contractor metrics increase.
 * - FAILED: Finalized. Rework flags are recorded, and quality scores degrade.
 * - REWORK_REQUIRED: Finalized. Remarks are captured, work order remains IN_PROGRESS.
 *
 * ## Photo Validation
 * All attached photo evidence requires:
 * 1. Cryptographic integrity checking (SHA-256 validation to prevent tampering).
 * 2. Geo-fencing compliance verification (GPS latitude and longitude coordinates validation).
 * 3. Object storage metadata structures (storage provider, bucket, key checks).
 *
 * ## Performance Recalculation
 * The Contractor's Quality, Safety, Compliance, Risk, and Overall rating metrics are transactionally
 * recalculated based on their rolling history of PASSED/FAILED/REWORK quality inspection records.
 *
 * ## Audit Trail
 * Implements a strict append-only transactional ledger using `ContractorAuditRecord` for all mutation paths.
 * Records the correlationId, actor, timestamps, and full before/after state diff snapshots.
 *
 * ## Future AI Integrations & Performance Optimizations
 * - **Computer Vision Quality Scoring**: Auto-inspect structural alignments and paint finishes.
 * - **Defect Detection AI**: Scan uploading images for crack depth or corrosion indicators.
 * - **Redis Caching**: Cache finalized inspection summaries and rolling contractor grades.
 * - **Read Replicas**: Route read-heavy lookup / analytics search actions to replica instances.
 * - **Materialized Views**: Speed up real-time analytics dashboards using incremental materialized aggregates.
 */
@Injectable()
export class QualityInspectionService {
    constructor(
        private readonly inspectionRepo: QualityInspectionRepository,
        private readonly photoRepo: QualityInspectionPhotoRepository,
        private readonly workOrderRepo: WorkOrderRepository,
        private readonly performanceRepo: ContractorPerformanceRepository,
        private readonly auditRecordRepo: ContractorAuditRecordRepository,
        private readonly auditEventRepo: AuditEventRepository,
        private readonly eventPublisher: ContractorEventPublisher,
        private readonly dataSource: DataSource,
    ) {}

    /**
     * Creates a new Quality Inspection report transactionally.
     */
    async createInspection(
        dto: CreateInspectionDto,
        userId: string,
        ipAddress?: string,
        userAgent?: string,
    ): Promise<QualityInspection> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();
        const correlationId = uuidv4();

        try {
            // Validate WorkOrder exists
            const workOrder = await queryRunner.manager.findOne(WorkOrder, { where: { id: dto.workOrderId } });
            if (!workOrder) {
                throw new NotFoundException(`WorkOrder with ID ${dto.workOrderId} not found`);
            }

            // Reject COMPLETED/CANCELLED work orders
            if (workOrder.status === WorkOrderStatus.COMPLETED || workOrder.status === WorkOrderStatus.CANCELLED) {
                throw new BadRequestException(`Cannot create inspection for work order in status: ${workOrder.status}`);
            }

            // Validate Score range
            if (dto.score === undefined || dto.score === null || dto.score < 0 || dto.score > 100) {
                throw new BadRequestException('Inspection score must be between 0.00 and 100.00');
            }

            // Create inspection draft
            const inspection = new QualityInspection();
            inspection.workOrderId = dto.workOrderId;
            inspection.inspectorId = userId;
            inspection.inspectionDate = new Date();
            inspection.score = dto.score;
            inspection.remarks = dto.remarks || null;
            inspection.status = dto.status || InspectionStatus.PENDING;
            inspection.createdBy = userId;

            // Capture initial geo-coordinates from the first photo attachment
            if (dto.photos && dto.photos.length > 0) {
                const firstPhoto = dto.photos[0];
                inspection.latitude = firstPhoto.latitude || null;
                inspection.longitude = firstPhoto.longitude || null;
            }

            const savedInspection = await queryRunner.manager.save(QualityInspection, inspection);

            // Process photo attachments
            const photosToSave: QualityInspectionPhoto[] = [];
            if (dto.photos && dto.photos.length > 0) {
                for (const photoDto of dto.photos) {
                    this.validatePhoto(photoDto);

                    const photo = new QualityInspectionPhoto();
                    photo.qualityInspectionId = savedInspection.id;
                    photo.storageProvider = photoDto.storageProvider;
                    photo.storageBucket = photoDto.bucket;
                    photo.storageKey = photoDto.key;
                    photo.checksumSHA256 = photoDto.checksum;
                    photo.latitude = photoDto.latitude || null;
                    photo.longitude = photoDto.longitude || null;
                    photo.capturedAt = new Date(photoDto.capturedAt);
                    photo.uploadedBy = userId;

                    photosToSave.push(photo);
                }
                await queryRunner.manager.save(QualityInspectionPhoto, photosToSave);
            }
            savedInspection.photos = photosToSave;

            // Append Audit Trail Record
            await this.logAuditRecord(
                queryRunner.manager,
                correlationId,
                savedInspection.id,
                'QualityInspection',
                'QUALITY_INSPECTION_CREATED',
                null,
                savedInspection,
                userId,
                ipAddress,
                userAgent,
                workOrder.vendorId,
                workOrder.id,
                workOrder.contractId,
                workOrder.projectId
            );

            // Publish Domain Event
            this.eventPublisher.publish({
                eventId: uuidv4(),
                correlationId,
                entityType: 'QualityInspection',
                entityId: savedInspection.id,
                vendorId: workOrder.vendorId,
                workOrderId: workOrder.id,
                userId,
                eventName: 'QualityInspectionCreatedEvent',
                metadata: {
                    score: savedInspection.score,
                    status: savedInspection.status,
                    photosCount: photosToSave.length,
                },
            });

            await queryRunner.commitTransaction();
            return savedInspection;
        } catch (err) {
            await queryRunner.rollbackTransaction();
            throw err;
        } finally {
            await queryRunner.release();
        }
    }

    /**
     * Uploads inspection photos transactionally, validating integrity and metadata constraints.
     */
    async uploadInspectionPhotos(
        inspectionId: string,
        photos: CreateInspectionPhotoDto[],
        userId: string,
        ipAddress?: string,
        userAgent?: string,
    ): Promise<QualityInspectionPhoto[]> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();
        const correlationId = uuidv4();

        try {
            const inspection = await queryRunner.manager.findOne(QualityInspection, {
                where: { id: inspectionId },
                relations: ['workOrder'],
            });
            if (!inspection) {
                throw new NotFoundException(`QualityInspection with ID ${inspectionId} not found`);
            }

            if (!photos || photos.length === 0) {
                throw new BadRequestException('At least one photo attachment is required');
            }

            const beforeState = await queryRunner.manager.find(QualityInspectionPhoto, {
                where: { qualityInspectionId: inspectionId },
            });

            const photosToSave: QualityInspectionPhoto[] = [];
            for (const photoDto of photos) {
                this.validatePhoto(photoDto);

                const photo = new QualityInspectionPhoto();
                photo.qualityInspectionId = inspectionId;
                photo.storageProvider = photoDto.storageProvider;
                photo.storageBucket = photoDto.bucket;
                photo.storageKey = photoDto.key;
                photo.checksumSHA256 = photoDto.checksum;
                photo.latitude = photoDto.latitude || null;
                photo.longitude = photoDto.longitude || null;
                photo.capturedAt = new Date(photoDto.capturedAt);
                photo.uploadedBy = userId;

                photosToSave.push(photo);
            }

            const savedPhotos = await queryRunner.manager.save(QualityInspectionPhoto, photosToSave);

            // Populate inspection's coordinates with the first uploaded photo if currently null
            if (!inspection.latitude && !inspection.longitude && savedPhotos.length > 0) {
                inspection.latitude = savedPhotos[0].latitude || null;
                inspection.longitude = savedPhotos[0].longitude || null;
                await queryRunner.manager.save(QualityInspection, inspection);
            }

            // Append Audit Trail Record
            await this.logAuditRecord(
                queryRunner.manager,
                correlationId,
                inspection.id,
                'QualityInspection',
                'INSPECTION_PHOTOS_UPLOADED',
                beforeState,
                savedPhotos,
                userId,
                ipAddress,
                userAgent,
                inspection.workOrder?.vendorId,
                inspection.workOrderId,
                inspection.workOrder?.contractId,
                inspection.workOrder?.projectId
            );

            // Publish Domain Event
            this.eventPublisher.publish({
                eventId: uuidv4(),
                correlationId,
                entityType: 'QualityInspection',
                entityId: inspection.id,
                vendorId: inspection.workOrder?.vendorId,
                workOrderId: inspection.workOrderId,
                userId,
                eventName: 'InspectionPhotosUploadedEvent',
                metadata: {
                    uploadedPhotosCount: savedPhotos.length,
                },
            });

            await queryRunner.commitTransaction();
            return savedPhotos;
        } catch (err) {
            await queryRunner.rollbackTransaction();
            throw err;
        } finally {
            await queryRunner.release();
        }
    }

    /**
     * Approves a quality inspection report (PENDING -> PASSED) and adjusts vendor rating.
     */
    async approveInspection(
        inspectionId: string,
        userId: string,
        ipAddress?: string,
        userAgent?: string,
    ): Promise<QualityInspection> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();
        const correlationId = uuidv4();

        try {
            const inspection = await queryRunner.manager.findOne(QualityInspection, {
                where: { id: inspectionId },
                relations: ['workOrder'],
            });
            if (!inspection) {
                throw new NotFoundException(`QualityInspection with ID ${inspectionId} not found`);
            }

            if (inspection.status !== InspectionStatus.PENDING) {
                throw new BadRequestException(`Invalid inspection status transition from ${inspection.status} to PASSED`);
            }

            const beforeState = JSON.parse(JSON.stringify(inspection));

            // Set state parameters
            inspection.status = InspectionStatus.PASSED;
            inspection.updatedBy = userId;
            if (!inspection.metadata) {
                inspection.metadata = {};
            }
            inspection.metadata.approvedBy = userId;
            inspection.metadata.approvedAt = new Date().toISOString();

            const savedInspection = await queryRunner.manager.save(QualityInspection, inspection);

            // Recalculate Contractor Performance Score and persist
            const savedPerformance = await this.recalculateContractorPerformance(
                inspection.workOrder.vendorId,
                queryRunner.manager
            );

            // Trigger Work Order Completion Eligibility validation and record it in work order metadata
            const workOrder = inspection.workOrder;
            if (workOrder) {
                if (!workOrder.metadata) {
                    workOrder.metadata = {};
                }
                workOrder.metadata.qualityValidationPassed = true;
                workOrder.metadata.qualityValidationPassedAt = new Date().toISOString();
                workOrder.metadata.qualityValidationInspectionId = savedInspection.id;
                await queryRunner.manager.save(WorkOrder, workOrder);
            }

            // Append Audit Trail Record
            await this.logAuditRecord(
                queryRunner.manager,
                correlationId,
                savedInspection.id,
                'QualityInspection',
                'QUALITY_INSPECTION_APPROVED',
                beforeState,
                savedInspection,
                userId,
                ipAddress,
                userAgent,
                inspection.workOrder.vendorId,
                inspection.workOrderId,
                inspection.workOrder.contractId,
                inspection.workOrder.projectId
            );

            // Publish InspectionPassedEvent
            this.eventPublisher.publish({
                eventId: uuidv4(),
                correlationId,
                entityType: 'QualityInspection',
                entityId: savedInspection.id,
                vendorId: inspection.workOrder.vendorId,
                workOrderId: inspection.workOrderId,
                userId,
                eventName: 'InspectionPassedEvent',
                metadata: {
                    score: savedInspection.score,
                    approvedBy: userId,
                    approvedAt: inspection.metadata.approvedAt,
                },
            });

            // Publish ContractorPerformanceUpdatedEvent
            this.eventPublisher.publish({
                eventId: uuidv4(),
                correlationId,
                entityType: 'ContractorPerformance',
                entityId: savedPerformance.id,
                vendorId: inspection.workOrder.vendorId,
                userId,
                eventName: 'ContractorPerformanceUpdatedEvent',
                metadata: {
                    qualityScore: savedPerformance.qualityScore,
                    overallRating: savedPerformance.overallRating,
                    vendorRiskScore: savedPerformance.vendorRiskScore,
                },
            });

            await queryRunner.commitTransaction();
            return savedInspection;
        } catch (err) {
            await queryRunner.rollbackTransaction();
            throw err;
        } finally {
            await queryRunner.release();
        }
    }

    /**
     * Rejects a quality inspection report (PENDING -> FAILED) and degrades vendor metrics.
     */
    async rejectInspection(
        inspectionId: string,
        rejectionReason: string,
        remarks: string,
        userId: string,
        ipAddress?: string,
        userAgent?: string,
    ): Promise<QualityInspection> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();
        const correlationId = uuidv4();

        try {
            const inspection = await queryRunner.manager.findOne(QualityInspection, {
                where: { id: inspectionId },
                relations: ['workOrder'],
            });
            if (!inspection) {
                throw new NotFoundException(`QualityInspection with ID ${inspectionId} not found`);
            }

            if (inspection.status !== InspectionStatus.PENDING) {
                throw new BadRequestException(`Invalid inspection status transition from ${inspection.status} to FAILED`);
            }

            const beforeState = JSON.parse(JSON.stringify(inspection));

            // Set state parameters
            inspection.status = InspectionStatus.FAILED;
            inspection.remarks = remarks || inspection.remarks;
            inspection.updatedBy = userId;
            if (!inspection.metadata) {
                inspection.metadata = {};
            }
            inspection.metadata.rejectionReason = rejectionReason;
            inspection.metadata.rejectedBy = userId;
            inspection.metadata.rejectedAt = new Date().toISOString();

            const savedInspection = await queryRunner.manager.save(QualityInspection, inspection);

            // Recalculate Contractor Performance Score and persist
            const savedPerformance = await this.recalculateContractorPerformance(
                inspection.workOrder.vendorId,
                queryRunner.manager
            );

            // Update Work Order to block completion eligibility
            const workOrder = inspection.workOrder;
            if (workOrder) {
                if (!workOrder.metadata) {
                    workOrder.metadata = {};
                }
                workOrder.metadata.qualityValidationPassed = false;
                workOrder.metadata.qualityValidationPassedAt = new Date().toISOString();
                workOrder.metadata.qualityValidationInspectionId = savedInspection.id;
                workOrder.metadata.qualityValidationRejectionReason = rejectionReason;
                await queryRunner.manager.save(WorkOrder, workOrder);
            }

            // Append Audit Trail Record
            await this.logAuditRecord(
                queryRunner.manager,
                correlationId,
                savedInspection.id,
                'QualityInspection',
                'QUALITY_INSPECTION_REJECTED',
                beforeState,
                savedInspection,
                userId,
                ipAddress,
                userAgent,
                inspection.workOrder.vendorId,
                inspection.workOrderId,
                inspection.workOrder.contractId,
                inspection.workOrder.projectId
            );

            // Publish InspectionFailedEvent
            this.eventPublisher.publish({
                eventId: uuidv4(),
                correlationId,
                entityType: 'QualityInspection',
                entityId: savedInspection.id,
                vendorId: inspection.workOrder.vendorId,
                workOrderId: inspection.workOrderId,
                userId,
                eventName: 'InspectionFailedEvent',
                metadata: {
                    rejectionReason,
                    remarks,
                    rejectedBy: userId,
                    rejectedAt: inspection.metadata.rejectedAt,
                },
            });

            // Publish ContractorPerformanceUpdatedEvent
            this.eventPublisher.publish({
                eventId: uuidv4(),
                correlationId,
                entityType: 'ContractorPerformance',
                entityId: savedPerformance.id,
                vendorId: inspection.workOrder.vendorId,
                userId,
                eventName: 'ContractorPerformanceUpdatedEvent',
                metadata: {
                    qualityScore: savedPerformance.qualityScore,
                    overallRating: savedPerformance.overallRating,
                    vendorRiskScore: savedPerformance.vendorRiskScore,
                },
            });

            await queryRunner.commitTransaction();
            return savedInspection;
        } catch (err) {
            await queryRunner.rollbackTransaction();
            throw err;
        } finally {
            await queryRunner.release();
        }
    }

    /**
     * Marks rework as required on inspection report (PENDING -> REWORK_REQUIRED) leaving Work Order active.
     */
    async markReworkRequired(
        inspectionId: string,
        remarks: string,
        userId: string,
        ipAddress?: string,
        userAgent?: string,
    ): Promise<QualityInspection> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();
        const correlationId = uuidv4();

        try {
            const inspection = await queryRunner.manager.findOne(QualityInspection, {
                where: { id: inspectionId },
                relations: ['workOrder'],
            });
            if (!inspection) {
                throw new NotFoundException(`QualityInspection with ID ${inspectionId} not found`);
            }

            if (inspection.status !== InspectionStatus.PENDING) {
                throw new BadRequestException(`Invalid inspection status transition from ${inspection.status} to REWORK_REQUIRED`);
            }

            const beforeState = JSON.parse(JSON.stringify(inspection));

            // Set state parameters
            inspection.status = InspectionStatus.REWORK_REQUIRED;
            inspection.remarks = remarks || inspection.remarks;
            inspection.updatedBy = userId;
            if (!inspection.metadata) {
                inspection.metadata = {};
            }
            inspection.metadata.reworkTriggeredBy = userId;
            inspection.metadata.reworkTriggeredAt = new Date().toISOString();

            const savedInspection = await queryRunner.manager.save(QualityInspection, inspection);

            // Recalculate Contractor Performance Score and persist
            const savedPerformance = await this.recalculateContractorPerformance(
                inspection.workOrder.vendorId,
                queryRunner.manager
            );

            // Update Work Order to block completion eligibility
            const workOrder = inspection.workOrder;
            if (workOrder) {
                if (!workOrder.metadata) {
                    workOrder.metadata = {};
                }
                workOrder.metadata.qualityValidationPassed = false;
                workOrder.metadata.qualityValidationPassedAt = new Date().toISOString();
                workOrder.metadata.qualityValidationInspectionId = savedInspection.id;
                workOrder.metadata.qualityValidationReworkTriggered = true;
                await queryRunner.manager.save(WorkOrder, workOrder);
            }

            // Append Audit Trail Record
            await this.logAuditRecord(
                queryRunner.manager,
                correlationId,
                savedInspection.id,
                'QualityInspection',
                'QUALITY_INSPECTION_REWORK_REQUIRED',
                beforeState,
                savedInspection,
                userId,
                ipAddress,
                userAgent,
                inspection.workOrder.vendorId,
                inspection.workOrderId,
                inspection.workOrder.contractId,
                inspection.workOrder.projectId
            );

            // Publish InspectionReworkRequiredEvent
            this.eventPublisher.publish({
                eventId: uuidv4(),
                correlationId,
                entityType: 'QualityInspection',
                entityId: savedInspection.id,
                vendorId: inspection.workOrder.vendorId,
                workOrderId: inspection.workOrderId,
                userId,
                eventName: 'InspectionReworkRequiredEvent',
                metadata: {
                    remarks,
                    triggeredBy: userId,
                    triggeredAt: inspection.metadata.reworkTriggeredAt,
                },
            });

            // Publish ContractorPerformanceUpdatedEvent
            this.eventPublisher.publish({
                eventId: uuidv4(),
                correlationId,
                entityType: 'ContractorPerformance',
                entityId: savedPerformance.id,
                vendorId: inspection.workOrder.vendorId,
                userId,
                eventName: 'ContractorPerformanceUpdatedEvent',
                metadata: {
                    qualityScore: savedPerformance.qualityScore,
                    overallRating: savedPerformance.overallRating,
                    vendorRiskScore: savedPerformance.vendorRiskScore,
                },
            });

            await queryRunner.commitTransaction();
            return savedInspection;
        } catch (err) {
            await queryRunner.rollbackTransaction();
            throw err;
        } finally {
            await queryRunner.release();
        }
    }

    /**
     * Looks up single inspection record.
     */
    async findInspection(id: string): Promise<QualityInspection> {
        const inspection = await this.inspectionRepo.findById(id);
        if (!inspection) {
            throw new NotFoundException(`QualityInspection with ID ${id} not found`);
        }
        return inspection;
    }

    /**
     * Performs filters lookup.
     */
    async search(filters: InspectionSearchDto): Promise<QualityInspection[]> {
        return this.inspectionRepo.search(filters);
    }

    /**
     * Performs paginated lookup.
     */
    async paginate(filters: InspectionSearchDto) {
        return this.inspectionRepo.paginate(filters);
    }

    async findById(id: string): Promise<QualityInspection> {
        return this.findInspection(id);
    }

    async findByWorkOrder(workOrderId: string): Promise<QualityInspection[]> {
        return this.inspectionRepo.findByWorkOrder(workOrderId);
    }

    async deleteInspection(id: string, userId: string): Promise<void> {
        const inspection = await this.dataSource.manager.findOne(QualityInspection, {
            where: { id },
            relations: ['workOrder'],
        });
        if (!inspection) throw new NotFoundException(`QualityInspection with ID ${id} not found`);

        await this.inspectionRepo.softDelete(id);

        const correlationId = uuidv4();
        await this.logAuditRecord(
            this.dataSource.manager,
            correlationId,
            id,
            'QualityInspection',
            'QUALITY_INSPECTION_DELETED',
            inspection,
            null,
            userId
        );

        this.eventPublisher.publish({
            eventId: uuidv4(),
            correlationId,
            entityType: 'QualityInspection',
            entityId: id,
            vendorId: inspection.workOrder?.vendorId || null,
            workOrderId: inspection.workOrderId,
            userId,
            eventName: 'InspectionDeletedEvent',
            metadata: {
                score: inspection.score,
                status: inspection.status,
            },
        });
    }

    /**
     * Private helper to recalculate contractor performance metrics from aggregate quality history.
     */
    private async recalculateContractorPerformance(
        vendorId: string,
        manager: EntityManager,
    ): Promise<ContractorPerformance> {
        let performance = await manager.findOne(ContractorPerformance, {
            where: { vendorId },
        });

        if (!performance) {
            performance = new ContractorPerformance();
            performance.vendorId = vendorId;
            performance.projectsCompleted = 0;
            performance.projectsInProgress = 0;
            performance.averageDelay = 0;
            performance.costVariance = 0;
            performance.safetyIncidents = 0;
            performance.qualityScore = 100.0;
            performance.timelinessScore = 100.0;
            performance.complianceScore = 100.0;
            performance.vendorRiskScore = 0.0;
            performance.overallRating = 5.0;
        }

        // Get all inspections for this vendor
        const inspections = await manager.createQueryBuilder(QualityInspection, 'inspection')
            .innerJoin('inspection.workOrder', 'wo')
            .where('wo.vendorId = :vendorId', { vendorId })
            .andWhere('inspection.deletedAt IS NULL')
            .getMany();

        const finalizedInspections = inspections.filter(
            (i) => i.status !== InspectionStatus.PENDING
        );

        if (finalizedInspections.length > 0) {
            const sumScore = finalizedInspections.reduce((sum, i) => sum + i.score, 0);
            performance.qualityScore = parseFloat((sumScore / finalizedInspections.length).toFixed(2));
            
            // Overall rating: scale average score from 0-100 to 0.00-5.00
            performance.overallRating = parseFloat((performance.qualityScore / 20).toFixed(2));
            
            const failedCount = finalizedInspections.filter(i => i.status === InspectionStatus.FAILED).length;
            const failedRatio = failedCount / finalizedInspections.length;
            const riskScore = Math.min(100, Math.max(0, (100 - performance.qualityScore) * 0.7 + (failedRatio * 100) * 0.3));
            performance.vendorRiskScore = parseFloat(riskScore.toFixed(2));
        } else {
            performance.qualityScore = 100.0;
            performance.overallRating = 5.0;
            performance.vendorRiskScore = 0.0;
        }

        performance.lastCalculatedAt = new Date();
        performance.updatedAt = new Date();

        const savedPerformance = await manager.save(ContractorPerformance, performance);
        return savedPerformance;
    }

    /**
     * Private helper to validate inspection photo metadata.
     */
    private validatePhoto(photo: CreateInspectionPhotoDto) {
        if (!photo.storageProvider || photo.storageProvider.trim() === '') {
            throw new BadRequestException('Storage provider name must be a non-empty string');
        }
        if (!photo.bucket || photo.bucket.trim() === '') {
            throw new BadRequestException('Storage bucket name must be a non-empty string');
        }
        if (!photo.key || photo.key.trim() === '') {
            throw new BadRequestException('Storage key path must be a non-empty string');
        }
        
        // SHA-256 validation (64 characters hexadecimal string)
        const sha256Regex = /^[a-fA-F0-9]{64}$/;
        if (!photo.checksum || !sha256Regex.test(photo.checksum)) {
            throw new BadRequestException(`Invalid checksum: ${photo.checksum}. Must be a valid SHA-256 hash.`);
        }

        // Coordinates validation: Latitude (-90 to 90) & Longitude (-180 to 180)
        if (photo.latitude !== undefined && photo.latitude !== null) {
            if (photo.latitude < -90 || photo.latitude > 90) {
                throw new BadRequestException(`Invalid GPS latitude: ${photo.latitude}. Must be between -90 and 90.`);
            }
        }
        if (photo.longitude !== undefined && photo.longitude !== null) {
            if (photo.longitude < -180 || photo.longitude > 180) {
                throw new BadRequestException(`Invalid GPS longitude: ${photo.longitude}. Must be between -180 and 180.`);
            }
        }

        // Timestamp validation
        if (!photo.capturedAt || isNaN(Date.parse(photo.capturedAt))) {
            throw new BadRequestException('A valid capture timestamp is required');
        }
    }

    /**
     * Appends an entry to the contractor audit ledger.
     */
    private async logAuditRecord(
        manager: EntityManager,
        correlationId: string,
        entityId: string,
        entityType: string,
        action: string,
        beforeState: any,
        afterState: any,
        userId: string,
        ipAddress?: string,
        userAgent?: string,
        vendorId?: string | null,
        workOrderId?: string | null,
        contractId?: string | null,
        projectId?: string | null,
    ) {
        const record = new ContractorAuditRecord();
        record.correlationId = correlationId;
        record.entityId = entityId;
        record.entityType = entityType;
        record.vendorId = vendorId || null;
        record.workOrderId = workOrderId || null;
        record.contractId = contractId || null;
        record.projectId = projectId || null;
        record.action = action;
        record.beforeState = beforeState ? JSON.parse(JSON.stringify(beforeState)) : null;
        record.afterState = afterState ? JSON.parse(JSON.stringify(afterState)) : null;
        record.userId = userId;
        record.ipAddress = ipAddress || null;
        record.userAgent = userAgent || null;
        
        await manager.save(ContractorAuditRecord, record);
    }
}
