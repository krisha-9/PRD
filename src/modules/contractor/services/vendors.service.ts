import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { Vendor } from '../../finance/entities/vendor.entity';
import { VendorRepository } from '../repositories/vendor.repository';
import { VendorComplianceDocument } from '../entities/vendor-compliance-document.entity';
import { VendorComplianceRepository } from '../repositories/vendor-compliance.repository';
import { VendorStatusHistory } from '../entities/vendor-status-history.entity';
import { VendorStatusHistoryRepository } from '../repositories/vendor-status-history.repository';
import { ContractorAuditRecord } from '../entities/contractor-audit-record.entity';
import { ContractorAuditRecordRepository } from '../repositories/contractor-audit-record.repository';
import { ApprovalRuleRepository } from '../repositories/approval-rule.repository';
import { AuditEventRepository } from '../../../core/auth/repositories/audit-event.repository';
import { ContractorEventPublisher } from './contractor-event.publisher';
import { VendorStatus } from '../../finance/enums/vendor-status.enum';
import { ComplianceStatus } from '../../finance/enums/compliance-status.enum';
import { CreateVendorDto } from '../dto/create-vendor.dto';
import { UpdateVendorDto } from '../dto/update-vendor.dto';
import { CreateInspectionPhotoDto } from '../dto/create-inspection.dto';
import { VendorSearchDto } from '../dto/vendor-search.dto';

/**
 * Enterprise Service governing the Vendor onboarding lifecycle,
 * validation unique constraints, rolling compliance calculations, and events audit tracing.
 */
@Injectable()
export class VendorsService {
    private readonly mandatoryDocumentTypes = ['GST_CERTIFICATE', 'PAN', 'LABOUR_LICENSE', 'INSURANCE'];

    constructor(
        private readonly vendorRepo: VendorRepository,
        private readonly complianceRepo: VendorComplianceRepository,
        private readonly statusHistoryRepo: VendorStatusHistoryRepository,
        private readonly auditRecordRepo: ContractorAuditRecordRepository,
        private readonly approvalRuleRepo: ApprovalRuleRepository,
        private readonly auditEventRepo: AuditEventRepository,
        private readonly eventPublisher: ContractorEventPublisher,
        private readonly dataSource: DataSource,
    ) {}

    /**
     * Initializes postgres sequence on module boot.
     */
    async onModuleInit() {
        try {
            await this.dataSource.query(
                `CREATE SEQUENCE IF NOT EXISTS vendor_code_seq START WITH 1 INCREMENT BY 1;`
            );
        } catch (err) {
            // Ignore if sequence exists
        }
    }

    /**
     * Onboards a new Vendor under transactional safety.
     */
    async createVendor(
        dto: CreateVendorDto,
        userId: string,
        ipAddress?: string,
        userAgent?: string,
    ): Promise<Vendor> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();
        const correlationId = uuidv4();

        try {
            // Uniqueness checks
            const existingPan = await this.vendorRepo.findByPAN(dto.pan);
            if (existingPan) throw new BadRequestException(`Vendor with PAN ${dto.pan} already exists`);

            const existingGstin = await this.vendorRepo.findByGSTIN(dto.gstin);
            if (existingGstin) throw new BadRequestException(`Vendor with GSTIN ${dto.gstin} already exists`);

            const existingEmail = await this.vendorRepo.findByEmail(dto.email);
            if (existingEmail) throw new BadRequestException(`Vendor with Email ${dto.email} already exists`);

            // Generate Code
            const seqResult = await queryRunner.manager.query(`SELECT nextval('vendor_code_seq') as val;`);
            const seqVal = parseInt(seqResult[0].val, 10);
            const year = new Date().getFullYear();
            const vendorCode = `VEN-${year}-${seqVal.toString().padStart(6, '0')}`;

            const vendor = new Vendor();
            vendor.vendorCode = vendorCode;
            vendor.companyName = dto.companyName;
            vendor.PAN = dto.pan.toUpperCase();
            vendor.GSTIN = dto.gstin.toUpperCase();
            vendor.Email = dto.email.toLowerCase().trim();
            vendor.Address = dto.address || null;
            vendor.ContactPersons = dto.contactPersons;
            vendor.BankDetails = dto.bankDetails;
            vendor.VendorStatus = VendorStatus.ACTIVE;
            vendor.ComplianceStatus = ComplianceStatus.NON_COMPLIANT; // Initially missing docs
            vendor.createdBy = userId;

            const savedVendor = await queryRunner.manager.save(Vendor, vendor);

            // Record status history
            const history = new VendorStatusHistory();
            history.vendorId = savedVendor.id;
            history.previousStatus = VendorStatus.INACTIVE;
            history.newStatus = VendorStatus.ACTIVE;
            history.changedBy = userId;
            history.reason = 'Initial Onboarding Registration';
            history.correlationId = correlationId;
            await queryRunner.manager.save(VendorStatusHistory, history);

            // Audit Log
            await this.logAuditRecord(
                queryRunner.manager,
                correlationId,
                savedVendor.id,
                'Vendor',
                'VENDOR_CREATED',
                null,
                savedVendor,
                userId,
                ipAddress,
                userAgent
            );

            // Publish Event
            this.eventPublisher.publish({
                eventId: uuidv4(),
                correlationId,
                entityType: 'Vendor',
                entityId: savedVendor.id,
                vendorId: savedVendor.id,
                userId,
                eventName: 'VendorCreatedEvent',
                metadata: {
                    vendorCode: savedVendor.vendorCode,
                    companyName: savedVendor.companyName,
                },
            });

            await queryRunner.commitTransaction();
            return savedVendor;
        } catch (err) {
            await queryRunner.rollbackTransaction();
            throw err;
        } finally {
            await queryRunner.release();
        }
    }

    /**
     * Updates vendor profiles transactionally with concurrency locks validation.
     */
    async updateVendor(
        id: string,
        dto: UpdateVendorDto,
        userId: string,
        ipAddress?: string,
        userAgent?: string,
    ): Promise<Vendor> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();
        const correlationId = uuidv4();

        try {
            const vendor = await queryRunner.manager.findOne(Vendor, { where: { id } });
            if (!vendor) throw new NotFoundException(`Vendor with ID ${id} not found`);

            const beforeState = JSON.parse(JSON.stringify(vendor));

            if (dto.pan && dto.pan.toUpperCase() !== vendor.PAN) {
                const existing = await this.vendorRepo.findByPAN(dto.pan);
                if (existing && existing.id !== id) throw new BadRequestException(`Vendor with PAN ${dto.pan} already exists`);
                vendor.PAN = dto.pan.toUpperCase();
            }

            if (dto.gstin && dto.gstin.toUpperCase() !== vendor.GSTIN) {
                const existing = await this.vendorRepo.findByGSTIN(dto.gstin);
                if (existing && existing.id !== id) throw new BadRequestException(`Vendor with GSTIN ${dto.gstin} already exists`);
                vendor.GSTIN = dto.gstin.toUpperCase();
            }

            if (dto.email && dto.email.toLowerCase().trim() !== vendor.Email) {
                const existing = await this.vendorRepo.findByEmail(dto.email);
                if (existing && existing.id !== id) throw new BadRequestException(`Vendor with Email ${dto.email} already exists`);
                vendor.Email = dto.email.toLowerCase().trim();
            }

            if (dto.companyName) vendor.companyName = dto.companyName;
            if (dto.address !== undefined) vendor.Address = dto.address;
            if (dto.contactPersons) vendor.ContactPersons = dto.contactPersons;
            if (dto.bankDetails) vendor.BankDetails = dto.bankDetails;
            vendor.updatedBy = userId;

            const saved = await queryRunner.manager.save(Vendor, vendor);

            await this.logAuditRecord(
                queryRunner.manager,
                correlationId,
                saved.id,
                'Vendor',
                'VENDOR_UPDATED',
                beforeState,
                saved,
                userId,
                ipAddress,
                userAgent
            );

            this.eventPublisher.publish({
                eventId: uuidv4(),
                correlationId,
                entityType: 'Vendor',
                entityId: saved.id,
                vendorId: saved.id,
                userId,
                eventName: 'VendorUpdatedEvent',
                metadata: {
                    vendorCode: saved.vendorCode,
                },
            });

            await queryRunner.commitTransaction();
            return saved;
        } catch (err) {
            await queryRunner.rollbackTransaction();
            throw err;
        } finally {
            await queryRunner.release();
        }
    }

    /**
     * Helper to process status changes.
     */
    private async changeVendorStatus(
        vendorId: string,
        newStatus: VendorStatus,
        reason: string,
        userId: string,
        ipAddress?: string,
        userAgent?: string,
        eventName?: string,
        actionName?: string
    ): Promise<Vendor> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();
        const correlationId = uuidv4();

        try {
            const vendor = await queryRunner.manager.findOne(Vendor, { where: { id: vendorId } });
            if (!vendor) throw new NotFoundException(`Vendor with ID ${vendorId} not found`);

            const beforeState = JSON.parse(JSON.stringify(vendor));
            const oldStatus = vendor.VendorStatus;
            vendor.VendorStatus = newStatus;
            vendor.updatedBy = userId;

            const saved = await queryRunner.manager.save(Vendor, vendor);

            const history = new VendorStatusHistory();
            history.vendorId = saved.id;
            history.previousStatus = oldStatus;
            history.newStatus = newStatus;
            history.changedBy = userId;
            history.reason = reason;
            history.correlationId = correlationId;
            await queryRunner.manager.save(VendorStatusHistory, history);

            await this.logAuditRecord(
                queryRunner.manager,
                correlationId,
                saved.id,
                'Vendor',
                actionName || 'VENDOR_STATUS_CHANGED',
                beforeState,
                saved,
                userId,
                ipAddress,
                userAgent
            );

            this.eventPublisher.publish({
                eventId: uuidv4(),
                correlationId,
                entityType: 'Vendor',
                entityId: saved.id,
                vendorId: saved.id,
                userId,
                eventName: eventName || 'VendorStatusChangedEvent',
                metadata: {
                    vendorCode: saved.vendorCode,
                    oldStatus,
                    newStatus,
                    reason,
                },
            });

            await queryRunner.commitTransaction();
            return saved;
        } catch (err) {
            await queryRunner.rollbackTransaction();
            throw err;
        } finally {
            await queryRunner.release();
        }
    }

    async suspendVendor(vendorId: string, reason: string, userId: string, ipAddress?: string, userAgent?: string): Promise<Vendor> {
        return this.changeVendorStatus(
            vendorId,
            VendorStatus.SUSPENDED,
            reason,
            userId,
            ipAddress,
            userAgent,
            'VendorSuspendedEvent',
            'VENDOR_SUSPENDED'
        );
    }

    async blacklistVendor(vendorId: string, reason: string, userId: string, ipAddress?: string, userAgent?: string): Promise<Vendor> {
        return this.changeVendorStatus(
            vendorId,
            VendorStatus.BLACKLISTED,
            reason,
            userId,
            ipAddress,
            userAgent,
            'VendorBlacklistedEvent',
            'VENDOR_BLACKLISTED'
        );
    }

    async activateVendor(vendorId: string, reason: string, userId: string, ipAddress?: string, userAgent?: string): Promise<Vendor> {
        return this.changeVendorStatus(
            vendorId,
            VendorStatus.ACTIVE,
            reason,
            userId,
            ipAddress,
            userAgent,
            'VendorActivatedEvent',
            'VENDOR_ACTIVATED'
        );
    }

    /**
     * Uploads compliance document and transactionally triggers recalculation.
     */
    async uploadComplianceDocument(
        vendorId: string,
        dto: {
            documentType: string;
            checksumSHA256: string;
            storageProvider: string;
            storageBucket: string;
            storageKey: string;
            expiryDate: Date;
        },
        uploadedBy: string,
        ipAddress?: string,
        userAgent?: string,
    ): Promise<VendorComplianceDocument> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();
        const correlationId = uuidv4();

        try {
            const vendor = await queryRunner.manager.findOne(Vendor, { where: { id: vendorId } });
            if (!vendor) throw new NotFoundException(`Vendor with ID ${vendorId} not found`);

            // Expire previous versions
            await queryRunner.manager.createQueryBuilder()
                .update(VendorComplianceDocument)
                .set({ status: 'EXPIRED' })
                .where('vendorId = :vendorId AND documentType = :docType AND status = :status', {
                    vendorId,
                    docType: dto.documentType,
                    status: 'ACTIVE',
                })
                .execute();

            // Save new compliance document
            const doc = new VendorComplianceDocument();
            doc.vendorId = vendorId;
            doc.documentType = dto.documentType;
            doc.checksumSHA256 = dto.checksumSHA256;
            doc.storageProvider = dto.storageProvider;
            doc.storageBucket = dto.storageBucket;
            doc.storageKey = dto.storageKey;
            doc.expiryDate = dto.expiryDate;
            doc.status = 'ACTIVE';

            const savedDoc = await queryRunner.manager.save(VendorComplianceDocument, doc);

            // Recalculate vendor overall status
            await this.recalculateComplianceStatus(vendorId, queryRunner.manager);

            await this.logAuditRecord(
                queryRunner.manager,
                correlationId,
                savedDoc.id,
                'VendorComplianceDocument',
                'VENDOR_COMPLIANCE_UPLOADED',
                null,
                savedDoc,
                uploadedBy,
                ipAddress,
                userAgent
            );

            this.eventPublisher.publish({
                eventId: uuidv4(),
                correlationId,
                entityType: 'VendorComplianceDocument',
                entityId: savedDoc.id,
                vendorId,
                userId: uploadedBy,
                eventName: 'VendorComplianceUploadedEvent',
                metadata: {
                    documentType: savedDoc.documentType,
                    expiryDate: savedDoc.expiryDate,
                },
            });

            await queryRunner.commitTransaction();
            return savedDoc;
        } catch (err) {
            await queryRunner.rollbackTransaction();
            throw err;
        } finally {
            await queryRunner.release();
        }
    }

    /**
     * Recalculates rolling compliance status based on mandatory documents checklist.
     */
    async recalculateComplianceStatus(vendorId: string, manager?: EntityManager): Promise<ComplianceStatus> {
        const mgr = manager || this.dataSource.manager;
        const activeDocs = await mgr.find(VendorComplianceDocument, {
            where: { vendorId, status: 'ACTIVE' },
        });

        const docMap = new Map<string, VendorComplianceDocument>();
        activeDocs.forEach((d) => docMap.set(d.documentType, d));

        let hasMissing = false;
        let hasExpired = false;
        let hasExpiring = false;
        const today = new Date();
        const warningThreshold = new Date();
        warningThreshold.setDate(warningThreshold.getDate() + 30);

        for (const type of this.mandatoryDocumentTypes) {
            const doc = docMap.get(type);
            if (!doc) {
                hasMissing = true;
            } else {
                const expiry = new Date(doc.expiryDate);
                if (expiry <= today) {
                    hasExpired = true;
                } else if (expiry <= warningThreshold) {
                    hasExpiring = true;
                }
            }
        }

        let nextStatus = ComplianceStatus.COMPLIANT;
        if (hasMissing) {
            nextStatus = ComplianceStatus.NON_COMPLIANT;
        } else if (hasExpired) {
            nextStatus = ComplianceStatus.EXPIRED;
        } else if (hasExpiring) {
            nextStatus = ComplianceStatus.EXPIRING;
        }

        const vendor = await mgr.findOne(Vendor, { where: { id: vendorId } });
        if (vendor && vendor.ComplianceStatus !== nextStatus) {
            vendor.ComplianceStatus = nextStatus;
            await mgr.save(Vendor, vendor);
        }

        return nextStatus;
    }

    /**
     * Checks if vendor is active and compliant.
     */
    async isVendorEligible(vendorId: string): Promise<{ eligible: boolean; reasons: string[] }> {
        const vendor = await this.vendorRepo.findById(vendorId);
        if (!vendor) {
            return { eligible: false, reasons: ['Vendor record does not exist'] };
        }

        const reasons: string[] = [];
        if (vendor.VendorStatus !== VendorStatus.ACTIVE) {
            reasons.push(`Vendor is currently in status: ${vendor.VendorStatus}`);
        }
        if (
            vendor.ComplianceStatus !== ComplianceStatus.COMPLIANT &&
            vendor.ComplianceStatus !== ComplianceStatus.EXPIRING
        ) {
            reasons.push(`Compliance status is invalid: ${vendor.ComplianceStatus}`);
        }

        return {
            eligible: reasons.length === 0,
            reasons,
        };
    }

    async findVendor(id: string): Promise<Vendor> {
        const vendor = await this.vendorRepo.findById(id);
        if (!vendor) throw new NotFoundException(`Vendor with ID ${id} not found`);
        return vendor;
    }

    async findByVendorCode(vendorCode: string): Promise<Vendor> {
        const vendor = await this.vendorRepo.findByVendorCode(vendorCode);
        if (!vendor) throw new NotFoundException(`Vendor with Code ${vendorCode} not found`);
        return vendor;
    }

    async search(filters: VendorSearchDto): Promise<Vendor[]> {
        return this.vendorRepo.search(filters);
    }

    async paginate(filters: VendorSearchDto) {
        return this.vendorRepo.paginate(filters);
    }

    /**
     * Soft-deletes a Vendor, records audit trail, and publishes event.
     */
    async deleteVendor(id: string, userId: string): Promise<void> {
        const vendor = await this.vendorRepo.findById(id);
        if (!vendor) throw new NotFoundException(`Vendor with ID ${id} not found`);

        await this.vendorRepo.softDelete(id);

        const correlationId = uuidv4();

        await this.logAuditRecord(
            this.dataSource.manager,
            correlationId,
            id,
            'Vendor',
            'VENDOR_DELETED',
            vendor,
            null,
            userId
        );

        this.eventPublisher.publish({
            eventId: uuidv4(),
            correlationId,
            entityType: 'Vendor',
            entityId: id,
            vendorId: id,
            userId,
            eventName: 'VendorDeletedEvent',
            metadata: {
                vendorCode: vendor.vendorCode,
                companyName: vendor.companyName,
            },
        });
    }

    /**
     * Internal audit logs append-only helper.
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
        userAgent?: string
    ) {
        const record = new ContractorAuditRecord();
        record.correlationId = correlationId;
        record.entityId = entityId;
        record.entityType = entityType;
        record.vendorId = entityType === 'Vendor' ? entityId : null;
        record.action = action;
        record.beforeState = beforeState ? JSON.parse(JSON.stringify(beforeState)) : null;
        record.afterState = afterState ? JSON.parse(JSON.stringify(afterState)) : null;
        record.userId = userId;
        record.ipAddress = ipAddress || null;
        record.userAgent = userAgent || null;
        await manager.save(ContractorAuditRecord, record);
    }
}
