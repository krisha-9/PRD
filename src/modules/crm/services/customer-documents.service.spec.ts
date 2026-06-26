import { Test, TestingModule } from '@nestjs/testing';
import { CustomerDocumentsService } from './customer-documents.service';
import { CustomerDocumentRepository } from '../repositories/customer-document.repository';
import { DocumentStorageService } from './document-storage.service';
import { LegalEventPublisher } from './legal-event.publisher';
import { LegalTimelineEventRepository } from '../repositories/legal-timeline-event.repository';
import { AuditEventRepository } from '../../../core/auth/repositories/audit-event.repository';
import { DataSource } from 'typeorm';
import { CustomerDocument } from '../entities/customer-document.entity';
import { DocumentStatus } from '../enums/document-status.enum';
import { DocumentType } from '../enums/document-type.enum';
import { StorageProvider } from '../enums/storage-provider.enum';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import * as crypto from 'crypto';

describe('CustomerDocumentsService', () => {
    let service: CustomerDocumentsService;
    let mockDocumentRepo: any;
    let mockStorageService: any;
    let mockEventPublisher: any;
    let mockTimelineRepo: any;
    let mockAuditEventRepo: any;
    let mockDataSource: any;

    let mockManagerFindOne: jest.Mock;
    let mockManagerSave: jest.Mock;
    let mockManagerSoftDelete: jest.Mock;

    const computeSHA256 = (buffer: Buffer): string => {
        return crypto.createHash('sha256').update(buffer).digest('hex');
    };

    beforeEach(async () => {
        mockDocumentRepo = {
            findLatestDocument: jest.fn(),
            findById: jest.fn(),
            paginate: jest.fn(),
        };

        mockStorageService = {
            upload: jest.fn(),
            download: jest.fn(),
            delete: jest.fn(),
        };

        mockEventPublisher = {
            publish: jest.fn(),
        };

        mockTimelineRepo = {};
        mockAuditEventRepo = {
            save: jest.fn(),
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
                CustomerDocumentsService,
                { provide: CustomerDocumentRepository, useValue: mockDocumentRepo },
                { provide: DocumentStorageService, useValue: mockStorageService },
                { provide: LegalTimelineEventRepository, useValue: mockTimelineRepo },
                { provide: AuditEventRepository, useValue: mockAuditEventRepo },
                { provide: LegalEventPublisher, useValue: mockEventPublisher },
                { provide: DataSource, useValue: mockDataSource },
            ],
        }).compile();

        service = module.get<CustomerDocumentsService>(CustomerDocumentsService);
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('uploadDocument', () => {
        it('✓ should upload valid document and set status to UPLOADED', async () => {
            const buffer = Buffer.from('my test file buffer');
            const checksum = computeSHA256(buffer);

            mockDocumentRepo.findLatestDocument.mockResolvedValue(null);
            mockManagerSave.mockImplementation((cls, val) => Promise.resolve(val));

            const result = await service.uploadDocument(
                {
                    customerId: 'c-1',
                    bookingId: 'b-1',
                    documentType: DocumentType.AADHAR,
                    documentName: 'aadhar.pdf',
                    storageBucket: 'vault',
                    storageKey: 'c-1/aadhar.pdf',
                    checksumSHA256: checksum,
                    mimeType: 'application/pdf',
                    fileSize: buffer.length,
                },
                buffer
            );

            expect(result.status).toBe(DocumentStatus.UPLOADED);
            expect(result.version).toBe(1);
            expect(result.checksumSHA256).toBe(checksum);
            expect(mockStorageService.upload).toHaveBeenCalledWith('vault', 'c-1/aadhar.pdf', buffer, 'application/pdf');
        });

        it('✓ should retire old version and increment version number for duplicate uploads', async () => {
            const buffer = Buffer.from('version two content');
            const checksum = computeSHA256(buffer);
            const existingDoc = { id: 'd-1', version: 1, status: DocumentStatus.VERIFIED } as CustomerDocument;

            mockDocumentRepo.findLatestDocument.mockResolvedValue(existingDoc);
            mockManagerSave.mockImplementation((cls, val) => Promise.resolve(val));

            const result = await service.uploadDocument(
                {
                    customerId: 'c-1',
                    bookingId: 'b-1',
                    documentType: DocumentType.AADHAR,
                    documentName: 'aadhar_v2.pdf',
                    storageBucket: 'vault',
                    storageKey: 'c-1/aadhar_v2.pdf',
                    checksumSHA256: checksum,
                    mimeType: 'application/pdf',
                    fileSize: buffer.length,
                },
                buffer
            );

            expect(result.version).toBe(2);
            expect(existingDoc.status).toBe(DocumentStatus.EXPIRED);
        });

        it('✓ should reject file if size exceeds 10MB limit', async () => {
            const largeBuffer = Buffer.alloc(11 * 1024 * 1024); // 11MB

            await expect(service.uploadDocument(
                {
                    customerId: 'c-1',
                    bookingId: 'b-1',
                    documentType: DocumentType.AADHAR,
                    documentName: 'large.pdf',
                    storageBucket: 'vault',
                    storageKey: 'c-1/large.pdf',
                    checksumSHA256: 'somechecksum',
                    mimeType: 'application/pdf',
                    fileSize: largeBuffer.length,
                },
                largeBuffer
            )).rejects.toThrow(BadRequestException);
        });

        it('✓ should reject invalid mime types', async () => {
            const buffer = Buffer.from('test executable');
            await expect(service.uploadDocument(
                {
                    customerId: 'c-1',
                    bookingId: 'b-1',
                    documentType: DocumentType.AADHAR,
                    documentName: 'malicious.exe',
                    storageBucket: 'vault',
                    storageKey: 'c-1/malicious.exe',
                    checksumSHA256: 'somechecksum',
                    mimeType: 'application/octet-stream',
                    fileSize: buffer.length,
                },
                buffer
            )).rejects.toThrow(BadRequestException);
        });

        it('✓ should reject upload if checksum mismatch occurs', async () => {
            const buffer = Buffer.from('content');
            await expect(service.uploadDocument(
                {
                    customerId: 'c-1',
                    bookingId: 'b-1',
                    documentType: DocumentType.AADHAR,
                    documentName: 'doc.pdf',
                    storageBucket: 'vault',
                    storageKey: 'c-1/doc.pdf',
                    checksumSHA256: 'wrongchecksum',
                    mimeType: 'application/pdf',
                    fileSize: buffer.length,
                },
                buffer
            )).rejects.toThrow(BadRequestException);
        });
    });

    describe('verifyDocument', () => {
        it('✓ should verify document status and publish domain event on checksum match', async () => {
            const buffer = Buffer.from('original file contents');
            const checksum = computeSHA256(buffer);
            const doc = {
                id: 'd-1',
                customerId: 'c-1',
                bookingId: 'b-1',
                checksumSHA256: checksum,
                storageBucket: 'vault',
                storageKey: 'doc.pdf',
                status: DocumentStatus.UPLOADED,
            } as CustomerDocument;

            mockManagerFindOne.mockResolvedValue(doc);
            mockStorageService.download.mockResolvedValue(buffer);
            mockManagerSave.mockImplementation((cls, val) => Promise.resolve(val));

            const result = await service.verifyDocument('d-1', 'MANUAL', 'Looks good', 'user-admin');

            expect(result.status).toBe(DocumentStatus.VERIFIED);
            expect(result.verifiedChecksum).toBe(checksum);
            expect(mockEventPublisher.publish).toHaveBeenCalledWith(expect.objectContaining({
                eventName: 'DocumentVerifiedEvent',
            }));
        });

        it('✓ should reject and throw BadRequestException if downloaded checksum mismatch', async () => {
            const doc = {
                id: 'd-1',
                checksumSHA256: 'original_checksum',
                storageBucket: 'vault',
                storageKey: 'doc.pdf',
                status: DocumentStatus.UPLOADED,
            } as CustomerDocument;

            mockManagerFindOne.mockResolvedValue(doc);
            mockStorageService.download.mockResolvedValue(Buffer.from('tampered content'));

            await expect(service.verifyDocument('d-1', 'MANUAL', 'Verify', 'user-admin'))
                .rejects.toThrow(BadRequestException);
            expect(doc.status).toBe(DocumentStatus.REJECTED);
        });
    });
});
