import { Test, TestingModule } from '@nestjs/testing';
import { InventoryController } from './inventory.controller';
import { InventoryService } from '../services/inventory.service';
import { JwtAuthGuard } from '../../../core/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../../core/auth/guards/permissions.guard';
import { Tower } from '../entities/tower.entity';
import { Floor } from '../entities/floor.entity';
import { Unit } from '../entities/unit.entity';
import { Request } from 'express';

describe('InventoryController', () => {
    let controller: InventoryController;
    let mockInventoryService: any;

    beforeEach(async () => {
        mockInventoryService = {
            createTower: jest.fn(),
            createFloor: jest.fn(),
            createUnit: jest.fn(),
            updateUnit: jest.fn(),
            searchInventory: jest.fn(),
        };

        const module: TestingModule = await Test.createTestingModule({
            controllers: [InventoryController],
            providers: [
                { provide: InventoryService, useValue: mockInventoryService },
            ],
        })
        .overrideGuard(JwtAuthGuard)
        .useValue({ canActivate: () => true })
        .overrideGuard(PermissionsGuard)
        .useValue({ canActivate: () => true })
        .compile();

        controller = module.get<InventoryController>(InventoryController);
    });

    const mockRequest = {
        user: { sub: 'user-uuid' },
    } as unknown as Request;

    it('should be defined', () => {
        expect(controller).toBeDefined();
    });

    it('✓ create tower', async () => {
        const mockTower = { id: 't-1', name: 'Tower A' } as Tower;
        mockInventoryService.createTower.mockResolvedValue(mockTower);

        const result = await controller.createTower({
            projectId: 'p-1',
            towerCode: 'TA',
            name: 'Tower A',
            totalFloors: 12,
        }, mockRequest);

        expect(mockInventoryService.createTower).toHaveBeenCalledWith(
            expect.objectContaining({ towerCode: 'TA' }),
            'user-uuid'
        );
        expect(result).toEqual(mockTower);
    });

    it('✓ create floor', async () => {
        const mockFloor = { id: 'f-1', floorNumber: 3 } as Floor;
        mockInventoryService.createFloor.mockResolvedValue(mockFloor);

        const result = await controller.createFloor({
            towerId: 't-1',
            floorNumber: 3,
        }, mockRequest);

        expect(mockInventoryService.createFloor).toHaveBeenCalledWith(
            expect.objectContaining({ floorNumber: 3 }),
            'user-uuid'
        );
        expect(result).toEqual(mockFloor);
    });

    it('✓ create unit', async () => {
        const mockUnit = { id: 'u-1', unitNumber: '301' } as Unit;
        mockInventoryService.createUnit.mockResolvedValue(mockUnit);

        const result = await controller.createUnit({
            projectId: 'p-1',
            towerId: 't-1',
            floorId: 'f-1',
            unitNumber: '301',
            unitType: '3BHK',
            carpetArea: 100,
            builtUpArea: 110,
            superBuiltUpArea: 120,
            basePrice: 6000000,
        }, mockRequest);

        expect(mockInventoryService.createUnit).toHaveBeenCalledWith(
            expect.objectContaining({ unitNumber: '301' }),
            'user-uuid'
        );
        expect(result).toEqual(mockUnit);
    });
});
