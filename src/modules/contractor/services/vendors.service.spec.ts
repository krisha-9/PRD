import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { VendorsService } from './vendors.service';
import { VendorRepository } from '../repositories/vendor.repository';
import { VendorComplianceRepository } from '../repositories/vendor-compliance.repository';
import { VendorStatusHistoryRepository } from '../repositories/vendor-status-history.repository';
import { ContractorAuditRecordRepository } from '../repositories/contractor-audit-record.repository';
import { ApprovalRuleRepository } from '../repositories/approval-rule.repository';
import { AuditEventRepository } from '../../../core/auth/repositories/audit-event.repository';
import { ContractorEventPublisher } from './contractor-event.publisher';
import { Vendor } from '../../finance/entities/vendor.entity';
import { VendorComplianceDocument } from '../entities/vendor-compliance-document.entity';
import { VendorStatus } from '../../finance/enums/vendor-status.enum';
import { ComplianceStatus } from '../../finance/enums/compliance-status.enum';
import { CreateVendorDto } from '../dto/create-vendor.dto';
import { UpdateVendorDto } from '../dto/update-vendor.dto';

describe('VendorsService', () => {
    let service: VendorsService;
    let mockVendorRepo: any;
    let mockComplianceRepo: any;
    let mockStatusHistoryRepo: any;
    let mockAuditRecordRepo: any;
    let mockApprovalRuleRepo: any;
    let mockAuditEventRepo: any;
    let mockEventPublisher: any;
    let mockDataSource: any;

    let mockManagerFindOne: jest.Mock;
    let mockManagerFind: jest.Mock;
    let mockManagerSave: jest.Mock;
    let mockManagerQuery: jest.Mock;
    let mockQueryRunner: any;

    beforeEach(async () => {
        mockVendorRepo = {
            findByPAN: jest.fn(),
            findByGSTIN: jest.fn(),
            findByEmail: jest.fn(),
            findByVendorCode: jest.fn(),
            findActiveVendors: jest.fn(),
            findSuspendedVendors: jest.fn(),
            findById: jest.fn(),
            softDelete: jest.fn(),
            paginate: jest.fn(),
            search: jest.fn(),
        };

        mockComplianceRepo = {
            findByVendor: jest.fn(),
        };

        mockStatusHistoryRepo = {};
        mockAuditRecordRepo = {};
        mockApprovalRuleRepo = {};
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
                    update: jest.fn().mockReturnThis(),
                    set: jest.fn().mockReturnThis(),
                    where: jest.fn().mockReturnThis(),
                    execute: jest.fn().mockResolvedValue(undefined),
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
                VendorsService,
                { provide: VendorRepository, useValue: mockVendorRepo },
                { provide: VendorComplianceRepository, useValue: mockComplianceRepo },
                { provide: VendorStatusHistoryRepository, useValue: mockStatusHistoryRepo },
                { provide: ContractorAuditRecordRepository, useValue: mockAuditRecordRepo },
                { provide: ApprovalRuleRepository, useValue: mockApprovalRuleRepo },
                { provide: AuditEventRepository, useValue: mockAuditEventRepo },
                { provide: ContractorEventPublisher, useValue: mockEventPublisher },
                { provide: DataSource, useValue: mockDataSource },
            ],
        }).compile();

        service = module.get<VendorsService>(VendorsService);
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('onModuleInit', () => {
        it('✓ should create postgres sequence successfully', async () => {
            await service.onModuleInit();
            expect(mockDataSource.query).toHaveBeenCalledWith(
                expect.stringContaining('CREATE SEQUENCE IF NOT EXISTS vendor_code_seq')
            );
        });

        it('✓ should ignore error if sequence creation query fails', async () => {
            mockDataSource.query.mockRejectedValueOnce(new Error('Sequence already exists'));
            await expect(service.onModuleInit()).resolves.toBeUndefined();
        });
    });

    describe('createVendor', () => {
        const dto: CreateVendorDto = {
            companyName: 'Acme Corp',
            pan: 'ABCDE1234F',
            gstin: '22ABCDE1234F1Z5',
            email: 'acme@example.com',
            address: '123 Acme St',
            contactPersons: [],
            bankDetails: {},
        };

        it('✓ should onboarding vendor successfully', async () => {
            mockVendorRepo.findByPAN.mockResolvedValue(null);
            mockVendorRepo.findByGSTIN.mockResolvedValue(null);
            mockVendorRepo.findByEmail.mockResolvedValue(null);
            mockManagerQuery.mockResolvedValueOnce([{ val: '100' }]);

            const savedVendor = {
                id: 'v-1',
                vendorCode: 'VEN-2026-000100',
                companyName: 'Acme Corp',
                PAN: 'ABCDE1234F',
                GSTIN: '22ABCDE1234F1Z5',
                Email: 'acme@example.com',
                VendorStatus: VendorStatus.ACTIVE,
                ComplianceStatus: ComplianceStatus.NON_COMPLIANT,
            };
            mockManagerSave.mockResolvedValue(savedVendor);

            const result = await service.createVendor(dto, 'user-1');

            expect(result.id).toBe('v-1');
            expect(result.vendorCode).toBe('VEN-2026-000100');
            expect(mockQueryRunner.commitTransaction).toHaveBeenCalled();
            expect(mockQueryRunner.release).toHaveBeenCalled();
            expect(mockEventPublisher.publish).toHaveBeenCalledWith(
                expect.objectContaining({
                    eventName: 'VendorCreatedEvent',
                    entityType: 'Vendor',
                })
            );
        });

        it('✓ should throw BadRequestException if duplicate PAN exists', async () => {
            mockVendorRepo.findByPAN.mockResolvedValue({ id: 'v-existing' });

            await expect(service.createVendor(dto, 'user-1')).rejects.toThrow(BadRequestException);
            expect(mockQueryRunner.rollbackTransaction).toHaveBeenCalled();
            expect(mockQueryRunner.release).toHaveBeenCalled();
        });

        it('✓ should throw BadRequestException if duplicate GSTIN exists', async () => {
            mockVendorRepo.findByPAN.mockResolvedValue(null);
            mockVendorRepo.findByGSTIN.mockResolvedValue({ id: 'v-existing' });

            await expect(service.createVendor(dto, 'user-1')).rejects.toThrow(BadRequestException);
        });

        it('✓ should throw BadRequestException if duplicate Email exists', async () => {
            mockVendorRepo.findByPAN.mockResolvedValue(null);
            mockVendorRepo.findByGSTIN.mockResolvedValue(null);
            mockVendorRepo.findByEmail.mockResolvedValue({ id: 'v-existing' });

            await expect(service.createVendor(dto, 'user-1')).rejects.toThrow(BadRequestException);
        });
    });

    describe('updateVendor', () => {
        const updateDto: UpdateVendorDto = {
            companyName: 'New Acme Corp',
            pan: 'FGHIJ5678K',
            gstin: '22FGHIJ5678K1Z5',
            email: 'newacme@example.com',
            address: '456 Acme St',
        };

        it('✓ should update vendor successfully', async () => {
            const existingVendor = {
                id: 'v-1',
                PAN: 'ABCDE1234F',
                GSTIN: '22ABCDE1234F1Z5',
                Email: 'acme@example.com',
            } as Vendor;
            mockManagerFindOne.mockResolvedValue(existingVendor);
            mockVendorRepo.findByPAN.mockResolvedValue(null);
            mockVendorRepo.findByGSTIN.mockResolvedValue(null);
            mockVendorRepo.findByEmail.mockResolvedValue(null);
            mockManagerSave.mockImplementation((cls, val) => Promise.resolve(val));

            const result = await service.updateVendor('v-1', updateDto, 'user-1');

            expect(result.companyName).toBe('New Acme Corp');
            expect(result.PAN).toBe('FGHIJ5678K');
            expect(result.GSTIN).toBe('22FGHIJ5678K1Z5');
            expect(result.Email).toBe('newacme@example.com');
            expect(mockQueryRunner.commitTransaction).toHaveBeenCalled();
            expect(mockQueryRunner.release).toHaveBeenCalled();
        });

        it('✓ should throw NotFoundException if vendor to update does not exist', async () => {
            mockManagerFindOne.mockResolvedValue(null);

            await expect(service.updateVendor('v-missing', updateDto, 'user-1')).rejects.toThrow(NotFoundException);
            expect(mockQueryRunner.rollbackTransaction).toHaveBeenCalled();
            expect(mockQueryRunner.release).toHaveBeenCalled();
        });

        it('✓ should throw BadRequestException on duplicate PAN during update', async () => {
            const existingVendor = { id: 'v-1', PAN: 'ABCDE1234F' } as Vendor;
            mockManagerFindOne.mockResolvedValue(existingVendor);
            mockVendorRepo.findByPAN.mockResolvedValue({ id: 'v-other' });

            await expect(service.updateVendor('v-1', updateDto, 'user-1')).rejects.toThrow(BadRequestException);
        });

        it('✓ should throw BadRequestException on duplicate GSTIN during update', async () => {
            const existingVendor = { id: 'v-1', GSTIN: '22ABCDE1234F1Z5' } as Vendor;
            mockManagerFindOne.mockResolvedValue(existingVendor);
            mockVendorRepo.findByPAN.mockResolvedValue(null);
            mockVendorRepo.findByGSTIN.mockResolvedValue({ id: 'v-other' });

            await expect(service.updateVendor('v-1', updateDto, 'user-1')).rejects.toThrow(BadRequestException);
        });

        it('✓ should throw BadRequestException on duplicate Email during update', async () => {
            const existingVendor = { id: 'v-1', Email: 'acme@example.com' } as Vendor;
            mockManagerFindOne.mockResolvedValue(existingVendor);
            mockVendorRepo.findByPAN.mockResolvedValue(null);
            mockVendorRepo.findByGSTIN.mockResolvedValue(null);
            mockVendorRepo.findByEmail.mockResolvedValue({ id: 'v-other' });

            await expect(service.updateVendor('v-1', updateDto, 'user-1')).rejects.toThrow(BadRequestException);
        });
    });

    describe('Vendor status lifecycles', () => {
        it('✓ should suspend vendor successfully', async () => {
            const vendor = { id: 'v-1', VendorStatus: VendorStatus.ACTIVE } as Vendor;
            mockManagerFindOne.mockResolvedValue(vendor);

            const result = await service.suspendVendor('v-1', 'Violation', 'user-1');

            expect(result.VendorStatus).toBe(VendorStatus.SUSPENDED);
            expect(mockEventPublisher.publish).toHaveBeenCalledWith(
                expect.objectContaining({
                    eventName: 'VendorSuspendedEvent',
                    entityId: 'v-1',
                })
            );
        });

        it('✓ should blacklist vendor successfully', async () => {
            const vendor = { id: 'v-1', VendorStatus: VendorStatus.ACTIVE } as Vendor;
            mockManagerFindOne.mockResolvedValue(vendor);

            const result = await service.blacklistVendor('v-1', 'Fraud', 'user-1');

            expect(result.VendorStatus).toBe(VendorStatus.BLACKLISTED);
            expect(mockEventPublisher.publish).toHaveBeenCalledWith(
                expect.objectContaining({
                    eventName: 'VendorBlacklistedEvent',
                    entityId: 'v-1',
                })
            );
        });

        it('✓ should activate vendor successfully', async () => {
            const vendor = { id: 'v-1', VendorStatus: VendorStatus.SUSPENDED } as Vendor;
            mockManagerFindOne.mockResolvedValue(vendor);

            const result = await service.activateVendor('v-1', 'Cleared', 'user-1');

            expect(result.VendorStatus).toBe(VendorStatus.ACTIVE);
            expect(mockEventPublisher.publish).toHaveBeenCalledWith(
                expect.objectContaining({
                    eventName: 'VendorActivatedEvent',
                    entityId: 'v-1',
                })
            );
        });
    });

    describe('uploadComplianceDocument', () => {
        const uploadDto = {
            documentType: 'GST_CERTIFICATE',
            checksumSHA256: 'checksum-hash-code',
            storageProvider: 'S3',
            storageBucket: 'bucket-name',
            storageKey: 'key-path',
            expiryDate: new Date(),
        };

        it('✓ should upload document and recalculate status successfully', async () => {
            const vendor = { id: 'v-1', ComplianceStatus: ComplianceStatus.NON_COMPLIANT } as Vendor;
            mockManagerFindOne.mockResolvedValueOnce(vendor).mockResolvedValueOnce(vendor);
            mockManagerFind.mockResolvedValue([]); // recalculate status finds no documents (missing)

            const result = await service.uploadComplianceDocument('v-1', uploadDto, 'user-1');

            expect(result.documentType).toBe('GST_CERTIFICATE');
            expect(mockQueryRunner.commitTransaction).toHaveBeenCalled();
        });

        it('✓ should throw NotFoundException if vendor does not exist', async () => {
            mockManagerFindOne.mockResolvedValue(null);

            await expect(service.uploadComplianceDocument('v-missing', uploadDto, 'user-1')).rejects.toThrow(NotFoundException);
        });
    });

    describe('recalculateComplianceStatus', () => {
        it('✓ should set COMPLIANT when all mandatory docs exist and are valid', async () => {
            const vendor = { id: 'v-1', ComplianceStatus: ComplianceStatus.NON_COMPLIANT } as Vendor;
            mockManagerFindOne.mockResolvedValue(vendor);

            const futureDate = new Date();
            futureDate.setDate(futureDate.getDate() + 60);

            const activeDocs = [
                { documentType: 'GST_CERTIFICATE', expiryDate: futureDate, status: 'ACTIVE' },
                { documentType: 'PAN', expiryDate: futureDate, status: 'ACTIVE' },
                { documentType: 'LABOUR_LICENSE', expiryDate: futureDate, status: 'ACTIVE' },
                { documentType: 'INSURANCE', expiryDate: futureDate, status: 'ACTIVE' },
            ] as VendorComplianceDocument[];
            mockManagerFind.mockResolvedValue(activeDocs);

            const nextStatus = await service.recalculateComplianceStatus('v-1');

            expect(nextStatus).toBe(ComplianceStatus.COMPLIANT);
            expect(vendor.ComplianceStatus).toBe(ComplianceStatus.COMPLIANT);
        });

        it('✓ should set NON_COMPLIANT if any document is missing', async () => {
            const vendor = { id: 'v-1', ComplianceStatus: ComplianceStatus.COMPLIANT } as Vendor;
            mockManagerFindOne.mockResolvedValue(vendor);

            const futureDate = new Date();
            futureDate.setDate(futureDate.getDate() + 60);

            const activeDocs = [
                { documentType: 'GST_CERTIFICATE', expiryDate: futureDate, status: 'ACTIVE' },
                { documentType: 'PAN', expiryDate: futureDate, status: 'ACTIVE' },
                // missing LABOUR_LICENSE and INSURANCE
            ] as VendorComplianceDocument[];
            mockManagerFind.mockResolvedValue(activeDocs);

            const nextStatus = await service.recalculateComplianceStatus('v-1');

            expect(nextStatus).toBe(ComplianceStatus.NON_COMPLIANT);
        });

        it('✓ should set EXPIRED if any mandatory document has expired', async () => {
            const vendor = { id: 'v-1', ComplianceStatus: ComplianceStatus.COMPLIANT } as Vendor;
            mockManagerFindOne.mockResolvedValue(vendor);

            const futureDate = new Date();
            futureDate.setDate(futureDate.getDate() + 60);
            const pastDate = new Date();
            pastDate.setDate(pastDate.getDate() - 10);

            const activeDocs = [
                { documentType: 'GST_CERTIFICATE', expiryDate: pastDate, status: 'ACTIVE' }, // expired
                { documentType: 'PAN', expiryDate: futureDate, status: 'ACTIVE' },
                { documentType: 'LABOUR_LICENSE', expiryDate: futureDate, status: 'ACTIVE' },
                { documentType: 'INSURANCE', expiryDate: futureDate, status: 'ACTIVE' },
            ] as VendorComplianceDocument[];
            mockManagerFind.mockResolvedValue(activeDocs);

            const nextStatus = await service.recalculateComplianceStatus('v-1');

            expect(nextStatus).toBe(ComplianceStatus.EXPIRED);
        });

        it('✓ should set EXPIRING if any document is within 30-day warning threshold', async () => {
            const vendor = { id: 'v-1', ComplianceStatus: ComplianceStatus.COMPLIANT } as Vendor;
            mockManagerFindOne.mockResolvedValue(vendor);

            const futureDate = new Date();
            futureDate.setDate(futureDate.getDate() + 60);
            const warningDate = new Date();
            warningDate.setDate(warningDate.getDate() + 5); // within 30 days

            const activeDocs = [
                { documentType: 'GST_CERTIFICATE', expiryDate: warningDate, status: 'ACTIVE' }, // expiring
                { documentType: 'PAN', expiryDate: futureDate, status: 'ACTIVE' },
                { documentType: 'LABOUR_LICENSE', expiryDate: futureDate, status: 'ACTIVE' },
                { documentType: 'INSURANCE', expiryDate: futureDate, status: 'ACTIVE' },
            ] as VendorComplianceDocument[];
            mockManagerFind.mockResolvedValue(activeDocs);

            const nextStatus = await service.recalculateComplianceStatus('v-1');

            expect(nextStatus).toBe(ComplianceStatus.EXPIRING);
        });
    });

    describe('isVendorEligible', () => {
        it('✓ should return eligible true if vendor status is ACTIVE and compliance compliant', async () => {
            const vendor = { id: 'v-1', VendorStatus: VendorStatus.ACTIVE, ComplianceStatus: ComplianceStatus.COMPLIANT } as Vendor;
            mockVendorRepo.findById.mockResolvedValue(vendor);

            const eligibility = await service.isVendorEligible('v-1');

            expect(eligibility.eligible).toBe(true);
            expect(eligibility.reasons.length).toBe(0);
        });

        it('✓ should return eligible false and collect reasons if invalid status and non-compliant', async () => {
            const vendor = { id: 'v-1', VendorStatus: VendorStatus.SUSPENDED, ComplianceStatus: ComplianceStatus.NON_COMPLIANT } as Vendor;
            mockVendorRepo.findById.mockResolvedValue(vendor);

            const eligibility = await service.isVendorEligible('v-1');

            expect(eligibility.eligible).toBe(false);
            expect(eligibility.reasons).toContain('Vendor is currently in status: SUSPENDED');
            expect(eligibility.reasons).toContain('Compliance status is invalid: NON_COMPLIANT');
        });
    });

    describe('deleteVendor', () => {
        it('✓ should soft delete vendor and write audit/events successfully', async () => {
            const vendor = { id: 'v-1', vendorCode: 'VEN-2026-000100', companyName: 'Acme Corp' } as Vendor;
            mockVendorRepo.findById.mockResolvedValue(vendor);
            mockVendorRepo.softDelete.mockResolvedValue(undefined);

            await service.deleteVendor('v-1', 'user-1');

            expect(mockVendorRepo.softDelete).toHaveBeenCalledWith('v-1');
            expect(mockEventPublisher.publish).toHaveBeenCalledWith(
                expect.objectContaining({
                    eventName: 'VendorDeletedEvent',
                    entityId: 'v-1',
                })
            );
        });

        it('✓ should throw NotFoundException if vendor does not exist', async () => {
            mockVendorRepo.findById.mockResolvedValue(null);

            await expect(service.deleteVendor('v-missing', 'user-1')).rejects.toThrow(NotFoundException);
        });
    });

    describe('General helpers search and paginate', () => {
        it('✓ should findVendor by ID successfully', async () => {
            const vendor = { id: 'v-1' } as Vendor;
            mockVendorRepo.findById.mockResolvedValue(vendor);

            const result = await service.findVendor('v-1');

            expect(result).toBe(vendor);
        });

        it('✓ should throw NotFoundException on findVendor if missing', async () => {
            mockVendorRepo.findById.mockResolvedValue(null);

            await expect(service.findVendor('v-missing')).rejects.toThrow(NotFoundException);
        });

        it('✓ should findByVendorCode successfully', async () => {
            const vendor = { id: 'v-1', vendorCode: 'V-1' } as Vendor;
            mockVendorRepo.findByVendorCode.mockResolvedValue(vendor);

            const result = await service.findByVendorCode('V-1');

            expect(result).toBe(vendor);
        });

        it('✓ should throw NotFoundException on findByVendorCode if missing', async () => {
            mockVendorRepo.findByVendorCode.mockResolvedValue(null);

            await expect(service.findByVendorCode('V-missing')).rejects.toThrow(NotFoundException);
        });

        it('✓ should delegate search and paginate requests to repository', async () => {
            mockVendorRepo.search.mockResolvedValue([]);
            mockVendorRepo.paginate.mockResolvedValue({ data: [], total: 0 });

            await service.search({});
            await service.paginate({});

            expect(mockVendorRepo.search).toHaveBeenCalled();
            expect(mockVendorRepo.paginate).toHaveBeenCalled();
        });
    });
});
