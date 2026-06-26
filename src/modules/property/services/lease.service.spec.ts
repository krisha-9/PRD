import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { LeaseService, LeaseEventPublisher } from './lease.service';
import { LeaseRepository } from '../repositories/lease.repository';
import { Property } from '../entities/property.entity';
import { PropertyStatus } from '../enums/property-status.enum';
import { LeaseStatus } from '../enums/lease-status.enum';
import { LeaseAgreement } from '../entities/lease-agreement.entity';
import { AuditEventRepository } from '../../../core/auth/repositories/audit-event.repository';
import { AuditEventType } from '../../../core/auth/enums/audit-event-type.enum';

describe('LeaseService', () => {
    let service: LeaseService;
    let mockLeaseRepo: any;
    let mockAuditEventRepo: any;
    let mockEventPublisher: any;
    let mockDataSource: any;

    let mockManagerFindOne: jest.Mock;
    let mockManagerFind: jest.Mock;
    let mockManagerSave: jest.Mock;
    let mockManagerQuery: jest.Mock;
    let mockQueryRunner: any;

    const userId = uuidv4();

    beforeEach(async () => {
        mockLeaseRepo = {
            findById: jest.fn(),
            findByLeaseNumber: jest.fn(),
            findActiveLeases: jest.fn(),
            findLeasesByProperty: jest.fn(),
            findLeasesByResident: jest.fn(),
            softDelete: jest.fn(),
            search: jest.fn(),
            paginate: jest.fn(),
        };

        mockAuditEventRepo = {
            save: jest.fn().mockImplementation((val) => Promise.resolve(val)),
        };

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
                update: jest.fn().mockResolvedValue({ affected: 1 }),
                softDelete: jest.fn().mockResolvedValue(undefined),
            },
        };

        mockDataSource = {
            createQueryRunner: jest.fn().mockReturnValue(mockQueryRunner),
            query: jest.fn().mockResolvedValue(undefined),
        };

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                LeaseService,
                { provide: LeaseRepository, useValue: mockLeaseRepo },
                { provide: AuditEventRepository, useValue: mockAuditEventRepo },
                { provide: LeaseEventPublisher, useValue: mockEventPublisher },
                { provide: DataSource, useValue: mockDataSource },
            ],
        }).compile();

        service = module.get<LeaseService>(LeaseService);
    });

    it('✓ Should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('createLease', () => {
        const createDto = {
            leaseNumber: 'LEASE-2026-0001',
            propertyId: uuidv4(),
            residentId: uuidv4(),
            startDate: '2026-07-01T00:00:00.000Z',
            endDate: '2027-06-30T23:59:59.999Z',
            rentAmount: 1200.00,
            securityDeposit: 2400.00,
            paymentDueDay: 5,
            status: LeaseStatus.ACTIVE,
            termsConditions: 'Rent increases by 5% upon renewal.',
            documentUrl: 'https://storage.com/lease.pdf',
            organizationId: uuidv4(),
            branchId: uuidv4(),
            projectId: uuidv4(),
        };

        it('✓ Should successfully create active lease and transition property status to OCCUPIED_TENANT', async () => {
            const property = new Property();
            property.id = createDto.propertyId;
            property.status = PropertyStatus.VACANT;

            mockManagerFindOne.mockResolvedValue(property);
            mockLeaseRepo.findByLeaseNumber.mockResolvedValue(null);

            const result = await service.createLease(createDto, userId);

            expect(result).toBeDefined();
            expect(result.leaseNumber).toBe(createDto.leaseNumber);
            expect(property.status).toBe(PropertyStatus.OCCUPIED_TENANT);
            expect(mockQueryRunner.commitTransaction).toHaveBeenCalled();
            expect(mockEventPublisher.publish).toHaveBeenCalledWith(
                expect.objectContaining({
                    eventName: 'LeaseCreatedEvent',
                })
            );
        });

        it('✓ Should throw BadRequestException if lease start date is after end date', async () => {
            const invalidDto = { ...createDto, startDate: '2027-01-01', endDate: '2026-01-01' };

            await expect(service.createLease(invalidDto, userId)).rejects.toThrow(BadRequestException);
            expect(mockQueryRunner.rollbackTransaction).toHaveBeenCalled();
        });

        it('✓ Should throw NotFoundException if property does not exist', async () => {
            mockManagerFindOne.mockResolvedValue(null);

            await expect(service.createLease(createDto, userId)).rejects.toThrow(NotFoundException);
            expect(mockQueryRunner.rollbackTransaction).toHaveBeenCalled();
        });
    });

    describe('updateLease', () => {
        const leaseId = uuidv4();
        const updateDto = {
            status: LeaseStatus.EXPIRED,
        };

        let existingLease: LeaseAgreement;
        let property: Property;

        beforeEach(() => {
            existingLease = new LeaseAgreement();
            existingLease.id = leaseId;
            existingLease.leaseNumber = 'LEASE-123';
            existingLease.propertyId = uuidv4();
            existingLease.startDate = new Date('2026-01-01');
            existingLease.endDate = new Date('2026-12-31');
            existingLease.status = LeaseStatus.ACTIVE;

            property = new Property();
            property.id = existingLease.propertyId;
            property.status = PropertyStatus.OCCUPIED_TENANT;
        });

        it('✓ Should update lease status and transition property back to VACANT if lease expires', async () => {
            mockLeaseRepo.findById.mockResolvedValue(existingLease);
            mockManagerFindOne.mockResolvedValue(property);

            const result = await service.updateLease(leaseId, updateDto, userId);

            expect(result.status).toBe(LeaseStatus.EXPIRED);
            expect(property.status).toBe(PropertyStatus.VACANT);
            expect(mockQueryRunner.commitTransaction).toHaveBeenCalled();
        });

        it('✓ Should throw NotFoundException if lease not found', async () => {
            mockLeaseRepo.findById.mockResolvedValue(null);

            await expect(service.updateLease(leaseId, updateDto, userId)).rejects.toThrow(NotFoundException);
        });
    });

    describe('terminateLease', () => {
        const leaseId = uuidv4();
        const reason = 'Tenant broke terms';

        it('✓ Should terminate active lease early and set property status to VACANT', async () => {
            const lease = new LeaseAgreement();
            lease.id = leaseId;
            lease.status = LeaseStatus.ACTIVE;
            lease.propertyId = uuidv4();

            const property = new Property();
            property.id = lease.propertyId;
            property.status = PropertyStatus.OCCUPIED_TENANT;

            mockLeaseRepo.findById.mockResolvedValue(lease);
            mockManagerFindOne.mockResolvedValue(property);

            const result = await service.terminateLease(leaseId, reason, userId);

            expect(result.status).toBe(LeaseStatus.TERMINATED);
            expect(result.termsConditions).toContain(reason);
            expect(property.status).toBe(PropertyStatus.VACANT);
            expect(mockQueryRunner.commitTransaction).toHaveBeenCalled();
            expect(mockEventPublisher.publish).toHaveBeenCalledWith(
                expect.objectContaining({
                    eventName: 'LeaseTerminatedEvent',
                })
            );
        });

        it('✓ Should throw BadRequestException if lease is not ACTIVE', async () => {
            const lease = new LeaseAgreement();
            lease.id = leaseId;
            lease.status = LeaseStatus.DRAFT;

            mockLeaseRepo.findById.mockResolvedValue(lease);

            await expect(service.terminateLease(leaseId, reason, userId)).rejects.toThrow(BadRequestException);
        });
    });
});
