import { Test, TestingModule } from '@nestjs/testing';
import { InventoryService } from './inventory.service';
import { ProjectRepository } from '../repositories/project.repository';
import { UnitRepository } from '../repositories/unit.repository';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Tower } from '../entities/tower.entity';
import { Floor } from '../entities/floor.entity';
import { AuditEventRepository } from '../../../core/auth/repositories/audit-event.repository';
import { Project } from '../entities/project.entity';
import { Unit } from '../entities/unit.entity';
import { UnitStatus } from '../enums/unit-status.enum';
import { NotFoundException, BadRequestException } from '@nestjs/common';

describe('InventoryService', () => {
    let service: InventoryService;
    let mockProjectRepo: any;
    let mockUnitRepo: any;
    let mockTowerRepo: any;
    let mockFloorRepo: any;
    let mockAuditEventRepo: any;

    beforeEach(async () => {
        mockProjectRepo = {
            findById: jest.fn(),
        };
        mockUnitRepo = {
            save: jest.fn(),
            findById: jest.fn(),
            search: jest.fn(),
            paginate: jest.fn(),
        };
        mockTowerRepo = {
            save: jest.fn(),
            findOne: jest.fn(),
        };
        mockFloorRepo = {
            save: jest.fn(),
            findOne: jest.fn(),
        };
        mockAuditEventRepo = {
            save: jest.fn(),
        };

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                InventoryService,
                { provide: ProjectRepository, useValue: mockProjectRepo },
                { provide: UnitRepository, useValue: mockUnitRepo },
                { provide: getRepositoryToken(Tower), useValue: mockTowerRepo },
                { provide: getRepositoryToken(Floor), useValue: mockFloorRepo },
                { provide: AuditEventRepository, useValue: mockAuditEventRepo },
            ],
        }).compile();

        service = module.get<InventoryService>(InventoryService);
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('createTower', () => {
        it('✓ should create tower and log audit event', async () => {
            mockProjectRepo.findById.mockResolvedValue({ id: 'p-1' } as Project);
            mockTowerRepo.findOne.mockResolvedValue(null);
            mockTowerRepo.save.mockImplementation((t) => Promise.resolve({ id: 't-1', ...t }));

            const result = await service.createTower({
                projectId: 'p-1',
                towerCode: 'T1',
                name: 'Tower 1',
                totalFloors: 10,
            }, 'user-1');

            expect(result.id).toBe('t-1');
            expect(mockTowerRepo.save).toHaveBeenCalled();
            expect(mockAuditEventRepo.save).toHaveBeenCalledWith(
                expect.objectContaining({ action: 'TOWER_CREATED' })
            );
        });

        it('✓ should throw NotFoundException if project not found', async () => {
            mockProjectRepo.findById.mockResolvedValue(null);

            await expect(service.createTower({
                projectId: 'p-1',
                towerCode: 'T1',
                name: 'Tower 1',
                totalFloors: 10,
            }, 'user-1')).rejects.toThrow(NotFoundException);
        });
    });

    describe('createFloor', () => {
        it('✓ should create floor in a tower', async () => {
            mockTowerRepo.findOne.mockResolvedValue({ id: 't-1', totalFloors: 10 } as Tower);
            mockFloorRepo.findOne.mockResolvedValue(null);
            mockFloorRepo.save.mockImplementation((f) => Promise.resolve({ id: 'f-1', ...f }));

            const result = await service.createFloor({
                towerId: 't-1',
                floorNumber: 5,
            }, 'user-1');

            expect(result.id).toBe('f-1');
            expect(mockFloorRepo.save).toHaveBeenCalled();
            expect(mockAuditEventRepo.save).toHaveBeenCalledWith(
                expect.objectContaining({ action: 'FLOOR_CREATED' })
            );
        });

        it('✓ should throw BadRequestException if floor exceeds total floors', async () => {
            mockTowerRepo.findOne.mockResolvedValue({ id: 't-1', totalFloors: 10 } as Tower);

            await expect(service.createFloor({
                towerId: 't-1',
                floorNumber: 15,
            }, 'user-1')).rejects.toThrow(BadRequestException);
        });
    });

    describe('createUnit', () => {
        it('✓ should create a unit', async () => {
            mockProjectRepo.findById.mockResolvedValue({ id: 'p-1' } as Project);
            mockTowerRepo.findOne.mockResolvedValue({ id: 't-1', projectId: 'p-1' } as Tower);
            mockFloorRepo.findOne.mockResolvedValue({ id: 'f-1', towerId: 't-1' } as Floor);
            mockUnitRepo.search.mockResolvedValue([]);
            mockUnitRepo.save.mockImplementation((u) => Promise.resolve({ id: 'u-1', ...u }));

            const result = await service.createUnit({
                projectId: 'p-1',
                towerId: 't-1',
                floorId: 'f-1',
                unitNumber: '101',
                unitType: '2BHK',
                carpetArea: 80,
                builtUpArea: 90,
                superBuiltUpArea: 100,
                basePrice: 5000000,
            }, 'user-1');

            expect(result.id).toBe('u-1');
            expect(mockUnitRepo.save).toHaveBeenCalled();
            expect(mockAuditEventRepo.save).toHaveBeenCalledWith(
                expect.objectContaining({ action: 'UNIT_CREATED' })
            );
        });
    });
});
