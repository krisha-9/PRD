import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException, ConflictException } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { ContractsService } from './contracts.service';
import { ContractRepository } from '../repositories/contract.repository';
import { VendorRepository } from '../repositories/vendor.repository';
import { ApprovalRuleRepository } from '../repositories/approval-rule.repository';
import { ContractorAuditRecordRepository } from '../repositories/contractor-audit-record.repository';
import { AuditEventRepository } from '../../../core/auth/repositories/audit-event.repository';
import { ContractorEventPublisher } from './contractor-event.publisher';
import { ContractorContract } from '../entities/contractor-contract.entity';
import { Vendor } from '../../finance/entities/vendor.entity';
import { ApprovalRule } from '../entities/approval-rule.entity';
import { UserRole } from '../../../core/auth/entities/user-role.entity';
import { Role } from '../../../core/auth/entities/role.entity';
import { ContractStatus } from '../../finance/enums/contract-status.enum';
import { VendorStatus } from '../../finance/enums/vendor-status.enum';
import { ComplianceStatus } from '../../finance/enums/compliance-status.enum';
import { CreateContractDto } from '../dto/create-contract.dto';
import { UpdateContractDto } from '../dto/update-contract.dto';

describe('ContractsService', () => {
    let service: ContractsService;
    let mockContractRepo: any;
    let mockVendorRepo: any;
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
        mockContractRepo = {
            findByContractNumber: jest.fn(),
            findActiveContracts: jest.fn(),
            findExpiredContracts: jest.fn(),
            findContractsByVendor: jest.fn(),
            findContractsByProject: jest.fn(),
            findLatestVersion: jest.fn(),
            findById: jest.fn(),
            softDelete: jest.fn(),
            paginate: jest.fn(),
            search: jest.fn(),
        };

        mockVendorRepo = {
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
                ContractsService,
                { provide: ContractRepository, useValue: mockContractRepo },
                { provide: VendorRepository, useValue: mockVendorRepo },
                { provide: ApprovalRuleRepository, useValue: mockApprovalRuleRepo },
                { provide: ContractorAuditRecordRepository, useValue: mockAuditRecordRepo },
                { provide: AuditEventRepository, useValue: mockAuditEventRepo },
                { provide: ContractorEventPublisher, useValue: mockEventPublisher },
                { provide: DataSource, useValue: mockDataSource },
            ],
        }).compile();

        service = module.get<ContractsService>(ContractsService);
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('onModuleInit', () => {
        it('✓ should create postgres sequence successfully', async () => {
            await service.onModuleInit();
            expect(mockDataSource.query).toHaveBeenCalledWith(
                expect.stringContaining('CREATE SEQUENCE IF NOT EXISTS contract_number_seq')
            );
        });
    });

    describe('createContract', () => {
        const dto: CreateContractDto = {
            vendorId: 'vendor-1',
            projectId: 'project-1',
            contractValue: 500000,
            retentionPercentage: 10,
            paymentTerms: 'Net 30',
            startDate: '2026-07-01',
            endDate: '2027-07-01',
        };

        it('✓ should create contract successfully', async () => {
            const vendor = { id: 'vendor-1', VendorStatus: VendorStatus.ACTIVE, ComplianceStatus: ComplianceStatus.COMPLIANT } as Vendor;
            mockManagerFindOne.mockResolvedValue(vendor);
            mockManagerQuery.mockResolvedValueOnce([{ val: '15' }]);

            const savedContract = {
                id: 'c-1',
                contractNumber: 'CON-2026-000015',
                contractVersion: 1,
                vendorId: 'vendor-1',
                contractValue: 500000,
                retentionPercentage: 10,
                retentionAmount: 50000,
                releasedRetention: 0,
                pendingRetention: 50000,
                status: ContractStatus.DRAFT,
            };
            mockManagerSave.mockResolvedValue(savedContract);

            const result = await service.createContract(dto, 'user-1');

            expect(result.id).toBe('c-1');
            expect(result.contractNumber).toBe('CON-2026-000015');
            expect(mockQueryRunner.commitTransaction).toHaveBeenCalled();
            expect(mockEventPublisher.publish).toHaveBeenCalledWith(
                expect.objectContaining({
                    eventName: 'ContractCreatedEvent',
                    entityType: 'ContractorContract',
                })
            );
        });

        it('✓ should throw ConflictException if database save unique code constraint fails', async () => {
            const vendor = { id: 'vendor-1', VendorStatus: VendorStatus.ACTIVE, ComplianceStatus: ComplianceStatus.COMPLIANT } as Vendor;
            mockManagerFindOne.mockResolvedValue(vendor);
            mockManagerSave.mockRejectedValueOnce(new ConflictException('Duplicate contract number'));

            await expect(service.createContract(dto, 'user-1')).rejects.toThrow(ConflictException);
            expect(mockQueryRunner.rollbackTransaction).toHaveBeenCalled();
        });

        it('✓ should reject inactive vendor', async () => {
            const vendor = { id: 'vendor-1', VendorStatus: VendorStatus.INACTIVE, ComplianceStatus: ComplianceStatus.COMPLIANT } as Vendor;
            mockManagerFindOne.mockResolvedValue(vendor);

            await expect(service.createContract(dto, 'user-1')).rejects.toThrow(BadRequestException);
        });

        it('✓ should reject suspended vendor', async () => {
            const vendor = { id: 'vendor-1', VendorStatus: VendorStatus.SUSPENDED, ComplianceStatus: ComplianceStatus.COMPLIANT } as Vendor;
            mockManagerFindOne.mockResolvedValue(vendor);

            await expect(service.createContract(dto, 'user-1')).rejects.toThrow(BadRequestException);
        });

        it('✓ should reject blacklisted vendor', async () => {
            const vendor = { id: 'vendor-1', VendorStatus: VendorStatus.BLACKLISTED, ComplianceStatus: ComplianceStatus.COMPLIANT } as Vendor;
            mockManagerFindOne.mockResolvedValue(vendor);

            await expect(service.createContract(dto, 'user-1')).rejects.toThrow(BadRequestException);
        });

        it('✓ should reject non-compliant vendor', async () => {
            const vendor = { id: 'vendor-1', VendorStatus: VendorStatus.ACTIVE, ComplianceStatus: ComplianceStatus.NON_COMPLIANT } as Vendor;
            mockManagerFindOne.mockResolvedValue(vendor);

            await expect(service.createContract(dto, 'user-1')).rejects.toThrow(BadRequestException);
        });
    });

    describe('Approval matrix rules', () => {
        it('✓ should resolve approval rule and approve successfully', async () => {
            const contract = { id: 'c-1', status: ContractStatus.DRAFT, contractValue: 150000, vendorId: 'v-1' } as ContractorContract;
            mockManagerFindOne.mockResolvedValueOnce(contract).mockResolvedValueOnce({ id: 'v-1', PAN: 'PAN123' }); // vendor lookup

            mockApprovalRuleRepo.findMatchingRule.mockResolvedValue({ id: 'rule-1', approverRole: 'FINANCE_DIRECTOR' });

            const result = await service.approveContract('c-1', 'user-1');

            expect(result.status).toBe(ContractStatus.APPROVED);
            expect(result.approvedBy).toBe('user-1');
            expect(mockEventPublisher.publish).toHaveBeenCalledWith(
                expect.objectContaining({
                    eventName: 'ContractApprovedEvent',
                })
            );
        });

        it('✓ should throw BadRequestException if approver role mismatch', async () => {
            const contract = { id: 'c-1', status: ContractStatus.DRAFT, contractValue: 150000, vendorId: 'v-1' } as ContractorContract;
            mockManagerFindOne.mockResolvedValueOnce(contract).mockResolvedValueOnce({ id: 'v-1', PAN: 'PAN123' });

            mockApprovalRuleRepo.findMatchingRule.mockResolvedValue({ id: 'rule-1', approverRole: 'PROCUREMENT_HEAD' });

            // User has FINANCE_DIRECTOR role from beforeEach mock QueryBuilder
            await expect(service.approveContract('c-1', 'user-1')).rejects.toThrow(BadRequestException);
        });
    });

    describe('Versioning lineage trees', () => {
        const updateDto: UpdateContractDto = {
            contractValue: 600000,
        };

        it('✓ should update draft contract in-place without versioning', async () => {
            const draftContract = {
                id: 'c-1',
                status: ContractStatus.DRAFT,
                contractVersion: 1,
                contractNumber: 'CON-2026-000001',
                contractValue: 500000,
                retentionPercentage: 10,
                releasedRetention: 0,
            } as ContractorContract;
            mockManagerFindOne.mockResolvedValue(draftContract);

            const result = await service.updateContract('c-1', updateDto, 'user-1');

            expect(result.contractValue).toBe(600000);
            expect(result.contractVersion).toBe(1);
            expect(mockQueryRunner.commitTransaction).toHaveBeenCalled();
        });

        it('✓ should spawn new version (N+1) when updating approved contract', async () => {
            const approvedContract = {
                id: 'c-ok',
                status: ContractStatus.APPROVED,
                contractVersion: 1,
                contractNumber: 'CON-2026-000001',
                contractValue: 500000,
                retentionPercentage: 10,
                releasedRetention: 0,
                parentContractId: null,
            } as ContractorContract;
            mockManagerFindOne.mockResolvedValue(approvedContract);

            const result = await service.updateContract('c-ok', updateDto, 'user-1');

            // Original contract: status archived, renamed number
            expect(approvedContract.status).toBe(ContractStatus.ARCHIVED);
            expect(approvedContract.contractNumber).toBe('CON-2026-000001-V1');

            // New contract (returned): version 2, parentContractId set to first, status draft
            expect(result.contractVersion).toBe(2);
            expect(result.parentContractId).toBe('c-ok');
            expect(result.status).toBe(ContractStatus.DRAFT);
            expect(result.contractNumber).toBe('CON-2026-000001');

            expect(mockEventPublisher.publish).toHaveBeenCalledWith(
                expect.objectContaining({
                    eventName: 'ContractVersionCreatedEvent',
                })
            );
        });
    });

    describe('State machine transitions', () => {
        it('✓ should activate contract successfully', async () => {
            const contract = { id: 'c-1', status: ContractStatus.APPROVED } as ContractorContract;
            mockManagerFindOne.mockResolvedValue(contract);

            const result = await service.activateContract('c-1', 'user-1');

            expect(result.status).toBe(ContractStatus.ACTIVE);
            expect(mockEventPublisher.publish).toHaveBeenCalledWith(
                expect.objectContaining({
                    eventName: 'ContractActivatedEvent',
                })
            );
        });

        it('✓ should terminate contract successfully', async () => {
            const contract = { id: 'c-1', status: ContractStatus.ACTIVE } as ContractorContract;
            mockManagerFindOne.mockResolvedValue(contract);

            const result = await service.terminateContract('c-1', 'Terminated', 'user-1');

            expect(result.status).toBe(ContractStatus.TERMINATED);
            expect(mockEventPublisher.publish).toHaveBeenCalledWith(
                expect.objectContaining({
                    eventName: 'ContractTerminatedEvent',
                })
            );
        });

        it('✓ should throw BadRequestException on invalid transition', async () => {
            const contract = { id: 'c-1', status: ContractStatus.DRAFT } as ContractorContract;
            mockManagerFindOne.mockResolvedValue(contract);

            await expect(service.terminateContract('c-1', 'Reason', 'user-1')).rejects.toThrow(BadRequestException);
        });
    });

    describe('Soft Delete draft contracts', () => {
        it('✓ should delete draft contract successfully', async () => {
            const contract = { id: 'c-1', status: ContractStatus.DRAFT, vendorId: 'v-1', contractNumber: 'CON-1' } as ContractorContract;
            mockContractRepo.findById.mockResolvedValue(contract);

            await service.deleteContract('c-1', 'user-1');

            expect(mockContractRepo.softDelete).toHaveBeenCalledWith('c-1');
            expect(mockEventPublisher.publish).toHaveBeenCalledWith(
                expect.objectContaining({
                    eventName: 'ContractDeletedEvent',
                    entityId: 'c-1',
                })
            );
        });

        it('✓ should throw BadRequestException if deleting non-draft contract', async () => {
            const contract = { id: 'c-1', status: ContractStatus.ACTIVE } as ContractorContract;
            mockContractRepo.findById.mockResolvedValue(contract);

            await expect(service.deleteContract('c-1', 'user-1')).rejects.toThrow(BadRequestException);
        });

        it('✓ should throw NotFoundException if contract does not exist', async () => {
            mockContractRepo.findById.mockResolvedValue(null);

            await expect(service.deleteContract('c-missing', 'user-1')).rejects.toThrow(NotFoundException);
        });
    });

    describe('General lookup methods', () => {
        it('✓ should findContract by ID', async () => {
            const contract = { id: 'c-1' } as ContractorContract;
            mockContractRepo.findById.mockResolvedValue(contract);

            const result = await service.findContract('c-1');
            expect(result).toBe(contract);
        });

        it('✓ should findByContractNumber', async () => {
            const contract = { id: 'c-1', contractNumber: 'CON-1' } as ContractorContract;
            mockContractRepo.findByContractNumber.mockResolvedValue(contract);

            const result = await service.findByContractNumber('CON-1');
            expect(result).toBe(contract);
        });

        it('✓ should findByVendor', async () => {
            mockContractRepo.findContractsByVendor.mockResolvedValue([]);
            const result = await service.findByVendor('v-1');
            expect(result).toBeDefined();
        });

        it('✓ should findByProject', async () => {
            mockContractRepo.findContractsByProject.mockResolvedValue([]);
            const result = await service.findByProject('p-1');
            expect(result).toBeDefined();
        });
    });
});
