import { Injectable, NotFoundException, BadRequestException, OnModuleInit } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import * as crypto from 'crypto';
import { CustomerDocumentRepository } from '../repositories/customer-document.repository';
import { DocumentStorageService } from './document-storage.service';
import { LegalEventPublisher } from './legal-event.publisher';
import { AuditEventRepository } from '../../../core/auth/repositories/audit-event.repository';
import { AuditEvent } from '../../../core/auth/entities/audit-event.entity';
import { AuditEventType } from '../../../core/auth/enums/audit-event-type.enum';
import { LegalTimelineEventRepository } from '../repositories/legal-timeline-event.repository';
import { LegalTimelineEvent } from '../entities/legal-timeline-event.entity';
import { CreateDocumentDto } from '../dto/create-document.dto';
import { DocumentSearchDto } from '../dto/document-search.dto';
import { CustomerDocument } from '../entities/customer-document.entity';
import { DocumentStatus } from '../enums/document-status.enum';

@Injectable()
export class CustomerDocumentsService {
    private readonly maxFileSize = 10 * 1024 * 1024; // 10MB
    private readonly allowedMimeTypes = [
        'application/pdf',
        'image/jpeg',
        'image/png',
        'image/jpg',
    ];

    constructor(
        private readonly documentRepo: CustomerDocumentRepository,
        private readonly storageService: DocumentStorageService,
        private readonly timelineRepo: LegalTimelineEventRepository,
        private readonly auditEventRepo: AuditEventRepository,
        private readonly eventPublisher: LegalEventPublisher,
        private readonly dataSource: DataSource,
    ) {}

    private computeSHA256(buffer: Buffer): string {
        return crypto.createHash('sha256').update(buffer).digest('hex');
    }

    private async logEvents(
        manager: EntityManager,
        action: string,
        doc: CustomerDocument,
        userId?: string,
        correlationId?: string,
        metadata?: any
    ) {
        const corrId = correlationId || uuidv4();

        const auditEvent = {
            eventType: AuditEventType.CRM_EVENT,
            module: 'CRM',
            action,
            entityType: 'CustomerDocument',
            entityId: doc.id,
            metadata: {
                documentId: doc.id,
                documentName: doc.documentName,
                documentType: doc.documentType,
                status: doc.status,
                version: doc.version,
                ...metadata,
                timestamp: new Date().toISOString(),
            },
            userId,
            correlationId: corrId,
        };
        await manager.save(AuditEvent, auditEvent);

        const timelineEvent = new LegalTimelineEvent();
        timelineEvent.entityType = 'CustomerDocument';
        timelineEvent.entityId = doc.id;
        timelineEvent.customerId = doc.customerId;
        timelineEvent.bookingId = doc.bookingId;
        timelineEvent.eventName = action;
        timelineEvent.eventTime = new Date();
        timelineEvent.metadata = {
            documentName: doc.documentName,
            documentType: doc.documentType,
            status: doc.status,
            version: doc.version,
            correlationId: corrId,
            ...metadata,
        };
        await manager.save(LegalTimelineEvent, timelineEvent);
    }

    async uploadDocument(
        dto: CreateDocumentDto,
        fileBuffer: Buffer,
        userId?: string,
        correlationId?: string
    ): Promise<CustomerDocument> {
        const corrId = correlationId || uuidv4();

        // 1. File Size Validation
        if (fileBuffer.length > this.maxFileSize) {
            throw new BadRequestException(`File size exceeds the limit of 10MB (Size: ${fileBuffer.length} bytes)`);
        }

        // 2. Mime Type Validation
        if (!this.allowedMimeTypes.includes(dto.mimeType)) {
            throw new BadRequestException(`Invalid file type: ${dto.mimeType}. Only PDF, JPEG, PNG are allowed.`);
        }

        // 3. Checksum verification on upload
        const computedChecksum = this.computeSHA256(fileBuffer);
        if (computedChecksum !== dto.checksumSHA256) {
            throw new BadRequestException(`Checksum verification failed. Uploaded checksum: ${computedChecksum}, expected: ${dto.checksumSHA256}`);
        }

        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();

        try {
            // Find latest version of document of this type for customer
            const latest = await this.documentRepo.findLatestDocument(dto.customerId, dto.documentType);
            let version = 1;

            if (latest) {
                version = latest.version + 1;
                // Retire old version status to EXPIRED
                latest.status = DocumentStatus.EXPIRED;
                await queryRunner.manager.save(CustomerDocument, latest);
                await this.logEvents(queryRunner.manager, 'DOCUMENT_EXPIRED', latest, userId, corrId, { retiredByVersion: version });
            }

            // Upload using storage service abstraction
            await this.storageService.upload(dto.storageBucket, dto.storageKey, fileBuffer, dto.mimeType);

            const doc = new CustomerDocument();
            doc.customerId = dto.customerId;
            doc.bookingId = dto.bookingId;
            doc.documentType = dto.documentType;
            doc.documentName = dto.documentName;
            doc.storageProvider = dto.storageProvider || latest?.storageProvider || doc.storageProvider;
            doc.storageBucket = dto.storageBucket;
            doc.storageKey = dto.storageKey;
            doc.checksumSHA256 = computedChecksum;
            doc.mimeType = dto.mimeType;
            doc.fileSize = fileBuffer.length;
            doc.version = version;
            doc.status = DocumentStatus.UPLOADED;
            doc.expiryDate = dto.expiryDate ? new Date(dto.expiryDate) : null;
            doc.metadata = dto.metadata || null;

            const saved = await queryRunner.manager.save(CustomerDocument, doc);
            await this.logEvents(queryRunner.manager, 'DOCUMENT_UPLOADED', saved, userId, corrId);

            await queryRunner.commitTransaction();
            return saved;
        } catch (err) {
            await queryRunner.rollbackTransaction();
            throw err;
        } finally {
            await queryRunner.release();
        }
    }

    async verifyDocument(
        id: string,
        verificationMethod: string,
        remarks: string,
        verifiedByUserId: string,
        correlationId?: string
    ): Promise<CustomerDocument> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();

        const corrId = correlationId || uuidv4();

        try {
            const doc = await queryRunner.manager.findOne(CustomerDocument, { where: { id } });
            if (!doc) {
                throw new NotFoundException(`Customer document with ID ${id} not found`);
            }

            // Recompute checksum: download file from abstraction layer and verify SHA-256
            let fileBuffer: Buffer;
            try {
                fileBuffer = await this.storageService.download(doc.storageBucket, doc.storageKey);
            } catch (err) {
                throw new BadRequestException(`Failed to download document for verification: ${(err as any).message}`);
            }

            const computedChecksum = this.computeSHA256(fileBuffer);
            if (computedChecksum !== doc.checksumSHA256) {
                doc.status = DocumentStatus.REJECTED;
                await queryRunner.manager.save(CustomerDocument, doc);
                await this.logEvents(queryRunner.manager, 'DOCUMENT_VERIFICATION_FAILED', doc, verifiedByUserId, corrId, {
                    error: 'SHA256 checksum mismatch, file may be tampered',
                    computedChecksum,
                    storedChecksum: doc.checksumSHA256
                });
                throw new BadRequestException(`Checksum mismatch: file has been tampered with or corrupted. Expected ${doc.checksumSHA256}, got ${computedChecksum}`);
            }

            doc.status = DocumentStatus.VERIFIED;
            doc.verifiedChecksum = computedChecksum;
            doc.verificationMethod = verificationMethod;
            doc.verificationRemarks = remarks;
            doc.verifiedBy = verifiedByUserId;
            doc.verifiedAt = new Date();

            const saved = await queryRunner.manager.save(CustomerDocument, doc);
            await this.logEvents(queryRunner.manager, 'DOCUMENT_VERIFIED', saved, verifiedByUserId, corrId);

            // Publish domain event
            this.eventPublisher.publish({
                eventId: uuidv4(),
                correlationId: corrId,
                entityType: 'CustomerDocument',
                entityId: saved.id,
                customerId: saved.customerId,
                bookingId: saved.bookingId,
                userId: verifiedByUserId,
                eventName: 'DocumentVerifiedEvent',
                metadata: {
                    documentType: saved.documentType,
                    documentName: saved.documentName,
                    version: saved.version,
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

    async rejectDocument(
        id: string,
        remarks: string,
        rejectedByUserId: string,
        correlationId?: string
    ): Promise<CustomerDocument> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();

        const corrId = correlationId || uuidv4();

        try {
            const doc = await queryRunner.manager.findOne(CustomerDocument, { where: { id } });
            if (!doc) {
                throw new NotFoundException(`Customer document with ID ${id} not found`);
            }

            doc.status = DocumentStatus.REJECTED;
            doc.verificationRemarks = remarks;
            doc.verifiedBy = rejectedByUserId;
            doc.verifiedAt = new Date();

            const saved = await queryRunner.manager.save(CustomerDocument, doc);
            await this.logEvents(queryRunner.manager, 'DOCUMENT_REJECTED', saved, rejectedByUserId, corrId);

            await queryRunner.commitTransaction();
            return saved;
        } catch (err) {
            await queryRunner.rollbackTransaction();
            throw err;
        } finally {
            await queryRunner.release();
        }
    }

    async getDocument(id: string): Promise<CustomerDocument> {
        const doc = await this.documentRepo.findById(id);
        if (!doc) {
            throw new NotFoundException(`Customer document with ID ${id} not found`);
        }
        return doc;
    }

    async searchDocuments(filters: DocumentSearchDto): Promise<{ items: CustomerDocument[]; total: number }> {
        return this.documentRepo.paginate(filters);
    }

    async deleteDocument(id: string, userId?: string, correlationId?: string): Promise<void> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();

        const corrId = correlationId || uuidv4();

        try {
            const doc = await queryRunner.manager.findOne(CustomerDocument, { where: { id } });
            if (!doc) {
                throw new NotFoundException(`Customer document with ID ${id} not found`);
            }

            // Remove file from storage
            try {
                await this.storageService.delete(doc.storageBucket, doc.storageKey);
            } catch (err) {
                // Log but continue deletion
            }

            await queryRunner.manager.softDelete(CustomerDocument, id);

            const auditEvent = {
                eventType: AuditEventType.CRM_EVENT,
                module: 'CRM',
                action: 'DOCUMENT_DELETED',
                entityType: 'CustomerDocument',
                entityId: id,
                metadata: {
                    documentId: id,
                    documentName: doc.documentName,
                    documentType: doc.documentType,
                    timestamp: new Date().toISOString(),
                },
                userId,
                correlationId: corrId,
            };
            await queryRunner.manager.save(AuditEvent, auditEvent);

            await queryRunner.commitTransaction();
        } catch (err) {
            await queryRunner.rollbackTransaction();
            throw err;
        } finally {
            await queryRunner.release();
        }
    }
}
