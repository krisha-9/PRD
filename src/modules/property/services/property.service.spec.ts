import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { PropertyService, PropertyEventPublisher } from './property.service';
import { PropertyRepository } from '../repositories/property.repository';
import { AuditEventRepository } from '../../../core/auth/repositories/audit-event.repository';
import { PropertyStatus } from '../enums/property-status.enum';
import { Property } from '../entities/property.entity';
import { PropertyOwnershipHistory } from '../entities/property-ownership-history.entity';
import { AuditEventType } from '../../../core/auth/enums/audit-event-type.enum';

describe('PropertyService', () => {
    let service: PropertyService;
    let mockPropertyRepo: any;
    let mockAuditEventRepo: any;
    let mockEventPublisher: any;
    let mockDataSource: any;

    let mockManagerFindOne: jest.Mock;
    let mockManagerFind: jest.Mock;
    let mockManagerSave: jest.Mock;
    let mockManagerUpdate: jest.Mock;
    let mockQueryRunner: any;

    const userId = uuidv4();

    beforeEach(async () => {
        mockPropertyRepo = {
            findById: jest.fn(),
            findByPropertyCode: jest.fn(),
            findPropertiesByOwner: jest.fn(),
            findPropertiesByProject: jest.fn(),
            findPropertiesByStatus: jest.fn(),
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
        mockManagerUpdate = jest.fn().mockResolvedValue({ affected: 1 });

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
                update: mockManagerUpdate,
                softDelete: jest.fn().mockResolvedValue(undefined),
            },
        };

        mockDataSource = {
            createQueryRunner: jest.fn().mockReturnValue(mockQueryRunner),
        };

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                PropertyService,
                { provide: PropertyRepository, useValue: mockPropertyRepo },
                { provide: AuditEventRepository, useValue: mockAuditEventRepo },
                { provide: PropertyEventPublisher, useValue: mockEventPublisher },
                { provide: DataSource, useValue: mockDataSource },
            ],
        }).compile();

        service = module.get<PropertyService>(PropertyService);
    });

    it('✓ Should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('createProperty', () => {
        const createDto = {
            propertyCode: 'PROP-2026-0001',
            possessionDate: '2026-06-26T22:00:00.000Z',
            status: PropertyStatus.VACANT,
            organizationId: uuidv4(),
            branchId: uuidv4(),
            projectId: uuidv4(),
            unitId: uuidv4(),
            ownerId: uuidv4(),
            roomId: uuidv4(),
        };

        it('✓ Should successfully onboard property and record initial ownership history', async () => {
            mockPropertyRepo.findByPropertyCode.mockResolvedValue(null);

            const result = await service.createProperty(createDto, userId);

            expect(result).toBeDefined();
            expect(result.propertyCode).toBe(createDto.propertyCode);
            expect(mockQueryRunner.connect).toHaveBeenCalled();
            expect(mockQueryRunner.startTransaction).toHaveBeenCalled();
            expect(mockQueryRunner.commitTransaction).toHaveBeenCalled();
            expect(mockQueryRunner.release).toHaveBeenCalled();
            expect(mockEventPublisher.publish).toHaveBeenCalledWith(
                expect.objectContaining({
                    eventName: 'PropertyCreatedEvent',
                    entityType: 'Property',
                })
            );
        });

        it('✓ Should throw BadRequestException if propertyCode already exists', async () => {
            mockPropertyRepo.findByPropertyCode.mockResolvedValue(new Property());

            await expect(service.createProperty(createDto, userId)).rejects.toThrow(BadRequestException);

            expect(mockQueryRunner.rollbackTransaction).toHaveBeenCalled();
            expect(mockQueryRunner.release).toHaveBeenCalled();
        });
    });

    describe('updateProperty', () => {
        const propertyId = uuidv4();
        const updateDto = {
            propertyCode: 'PROP-2026-UPDATED',
            status: PropertyStatus.OCCUPIED_TENANT,
            ownerId: uuidv4(),
        };

        let existingProperty: Property;

        beforeEach(() => {
            existingProperty = new Property();
            existingProperty.id = propertyId;
            existingProperty.propertyCode = 'PROP-2026-0001';
            existingProperty.organizationId = uuidv4();
            existingProperty.branchId = uuidv4();
            existingProperty.projectId = uuidv4();
            existingProperty.ownerId = uuidv4();
        });

        it('✓ Should successfully update property and deactivate prior ownership histories if owner changes', async () => {
            mockPropertyRepo.findById.mockResolvedValue(existingProperty);
            mockPropertyRepo.findByPropertyCode.mockResolvedValue(null);

            const result = await service.updateProperty(propertyId, updateDto, userId);

            expect(result).toBeDefined();
            expect(mockManagerUpdate).toHaveBeenCalledWith(
                PropertyOwnershipHistory,
                expect.any(Object),
                expect.any(Object)
            );
            expect(mockQueryRunner.commitTransaction).toHaveBeenCalled();
            expect(mockEventPublisher.publish).toHaveBeenCalledWith(
                expect.objectContaining({
                    eventName: 'PropertyUpdatedEvent',
                })
            );
        });

        it('✓ Should throw NotFoundException if property does not exist', async () => {
            mockPropertyRepo.findById.mockResolvedValue(null);

            await expect(service.updateProperty(propertyId, updateDto, userId)).rejects.toThrow(NotFoundException);
            expect(mockQueryRunner.rollbackTransaction).toHaveBeenCalled();
        });
    });

    describe('deleteProperty', () => {
        const propertyId = uuidv4();

        it('✓ Should soft-delete property successfully', async () => {
            const property = new Property();
            property.id = propertyId;
            property.propertyCode = 'PROP-2026-0001';

            mockPropertyRepo.findById.mockResolvedValue(property);

            await service.deleteProperty(propertyId, userId);

            expect(mockQueryRunner.commitTransaction).toHaveBeenCalled();
            expect(mockEventPublisher.publish).toHaveBeenCalledWith(
                expect.objectContaining({
                    eventName: 'PropertyDeletedEvent',
                    entityId: propertyId,
                })
            );
        });

        it('✓ Should throw NotFoundException if property not found during deletion', async () => {
            mockPropertyRepo.findById.mockResolvedValue(null);

            await expect(service.deleteProperty(propertyId, userId)).rejects.toThrow(NotFoundException);
            expect(mockQueryRunner.rollbackTransaction).toHaveBeenCalled();
        });
    });

    describe('findProperty & findByPropertyCode', () => {
        const propertyId = uuidv4();

        it('✓ Should find property by ID', async () => {
            const property = new Property();
            property.id = propertyId;
            mockPropertyRepo.findById.mockResolvedValue(property);

            const result = await service.findProperty(propertyId);
            expect(result.id).toBe(propertyId);
        });

        it('✓ Should throw NotFoundException if property not found by ID', async () => {
            mockPropertyRepo.findById.mockResolvedValue(null);
            await expect(service.findProperty(propertyId)).rejects.toThrow(NotFoundException);
        });

        it('✓ Should find property by propertyCode', async () => {
            const property = new Property();
            property.propertyCode = 'PROP-123';
            mockPropertyRepo.findByPropertyCode.mockResolvedValue(property);

            const result = await service.findByPropertyCode('PROP-123');
            expect(result.propertyCode).toBe('PROP-123');
        });

        it('✓ Should throw NotFoundException if property not found by code', async () => {
            mockPropertyRepo.findByPropertyCode.mockResolvedValue(null);
            await expect(service.findByPropertyCode('PROP-123')).rejects.toThrow(NotFoundException);
        });
    });
});
