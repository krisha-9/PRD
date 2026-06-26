import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { ResidentService, ResidentEventPublisher } from './resident.service';
import { ResidentRepository } from '../repositories/resident.repository';
import { AuditEventRepository } from '../../../core/auth/repositories/audit-event.repository';
import { ResidentStatus } from '../enums/resident-status.enum';
import { ResidentType } from '../enums/resident-type.enum';
import { Resident } from '../entities/resident.entity';
import { AuditEventType } from '../../../core/auth/enums/audit-event-type.enum';

describe('ResidentService', () => {
    let service: ResidentService;
    let mockResidentRepo: any;
    let mockAuditEventRepo: any;
    let mockEventPublisher: any;
    let mockDataSource: any;

    let mockManagerFindOne: jest.Mock;
    let mockManagerFind: jest.Mock;
    let mockManagerSave: jest.Mock;
    let mockQueryRunner: any;

    const userId = uuidv4();

    beforeEach(async () => {
        mockResidentRepo = {
            findById: jest.fn(),
            findActiveResidents: jest.fn(),
            findResidentsByProperty: jest.fn(),
            findResidentsByCustomer: jest.fn(),
            findResidentsByProject: jest.fn(),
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
                softDelete: jest.fn().mockResolvedValue(undefined),
            },
        };

        mockDataSource = {
            createQueryRunner: jest.fn().mockReturnValue(mockQueryRunner),
        };

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                ResidentService,
                { provide: ResidentRepository, useValue: mockResidentRepo },
                { provide: AuditEventRepository, useValue: mockAuditEventRepo },
                { provide: ResidentEventPublisher, useValue: mockEventPublisher },
                { provide: DataSource, useValue: mockDataSource },
            ],
        }).compile();

        service = module.get<ResidentService>(ResidentService);
    });

    it('✓ Should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('createResident', () => {
        const createDto = {
            organizationId: uuidv4(),
            branchId: uuidv4(),
            projectId: uuidv4(),
            propertyId: uuidv4(),
            customerId: uuidv4(),
            residentType: ResidentType.TENANT_RESIDENT,
            status: ResidentStatus.ACTIVE,
            digitalWalletBalance: 50.00,
        };

        it('✓ Should successfully onboard resident and trigger audit logs & events', async () => {
            const result = await service.createResident(createDto, userId);

            expect(result).toBeDefined();
            expect(result.residentType).toBe(createDto.residentType);
            expect(result.digitalWalletBalance).toBe(createDto.digitalWalletBalance);
            expect(mockQueryRunner.connect).toHaveBeenCalled();
            expect(mockQueryRunner.startTransaction).toHaveBeenCalled();
            expect(mockQueryRunner.commitTransaction).toHaveBeenCalled();
            expect(mockQueryRunner.release).toHaveBeenCalled();
            expect(mockEventPublisher.publish).toHaveBeenCalledWith(
                expect.objectContaining({
                    eventName: 'ResidentCreatedEvent',
                    entityType: 'Resident',
                })
            );
        });

        it('✓ Should rollback transaction if saving fails', async () => {
            mockManagerSave.mockRejectedValue(new Error('DB Save Error'));

            await expect(service.createResident(createDto, userId)).rejects.toThrow('DB Save Error');

            expect(mockQueryRunner.rollbackTransaction).toHaveBeenCalled();
            expect(mockQueryRunner.release).toHaveBeenCalled();
        });
    });

    describe('updateResident', () => {
        const residentId = uuidv4();
        const updateDto = {
            residentType: ResidentType.OWNER_RESIDENT,
            status: ResidentStatus.SUSPENDED,
            digitalWalletBalance: 150.00,
        };

        let existingResident: Resident;

        beforeEach(() => {
            existingResident = new Resident();
            existingResident.id = residentId;
            existingResident.residentType = ResidentType.TENANT_RESIDENT;
            existingResident.status = ResidentStatus.ACTIVE;
            existingResident.digitalWalletBalance = 0.00;
        });

        it('✓ Should successfully update resident details and log audit trail', async () => {
            mockResidentRepo.findById.mockResolvedValue(existingResident);

            const result = await service.updateResident(residentId, updateDto, userId);

            expect(result).toBeDefined();
            expect(result.residentType).toBe(updateDto.residentType);
            expect(result.status).toBe(updateDto.status);
            expect(result.digitalWalletBalance).toBe(updateDto.digitalWalletBalance);
            expect(mockQueryRunner.commitTransaction).toHaveBeenCalled();
            expect(mockEventPublisher.publish).toHaveBeenCalledWith(
                expect.objectContaining({
                    eventName: 'ResidentUpdatedEvent',
                })
            );
        });

        it('✓ Should throw NotFoundException if resident does not exist', async () => {
            mockResidentRepo.findById.mockResolvedValue(null);

            await expect(service.updateResident(residentId, updateDto, userId)).rejects.toThrow(NotFoundException);
            expect(mockQueryRunner.rollbackTransaction).toHaveBeenCalled();
        });
    });

    describe('deleteResident', () => {
        const residentId = uuidv4();

        it('✓ Should soft-delete resident successfully', async () => {
            const resident = new Resident();
            resident.id = residentId;
            resident.status = ResidentStatus.ACTIVE;

            mockResidentRepo.findById.mockResolvedValue(resident);

            await service.deleteResident(residentId, userId);

            expect(mockQueryRunner.commitTransaction).toHaveBeenCalled();
            expect(mockEventPublisher.publish).toHaveBeenCalledWith(
                expect.objectContaining({
                    eventName: 'ResidentDeletedEvent',
                    entityId: residentId,
                })
            );
        });

        it('✓ Should throw NotFoundException if resident not found during deletion', async () => {
            mockResidentRepo.findById.mockResolvedValue(null);

            await expect(service.deleteResident(residentId, userId)).rejects.toThrow(NotFoundException);
            expect(mockQueryRunner.rollbackTransaction).toHaveBeenCalled();
        });
    });

    describe('findResident', () => {
        const residentId = uuidv4();

        it('✓ Should find resident by ID', async () => {
            const resident = new Resident();
            resident.id = residentId;
            mockResidentRepo.findById.mockResolvedValue(resident);

            const result = await service.findResident(residentId);
            expect(result.id).toBe(residentId);
        });

        it('✓ Should throw NotFoundException if resident not found by ID', async () => {
            mockResidentRepo.findById.mockResolvedValue(null);
            await expect(service.findResident(residentId)).rejects.toThrow(NotFoundException);
        });
    });
});
