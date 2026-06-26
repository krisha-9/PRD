import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, EntityManager } from 'typeorm';
import { ProjectRepository } from '../repositories/project.repository';
import { UnitRepository } from '../repositories/unit.repository';
import { Tower } from '../entities/tower.entity';
import { Floor } from '../entities/floor.entity';
import { Unit } from '../entities/unit.entity';
import { CreateTowerDto } from '../dto/create-tower.dto';
import { CreateFloorDto } from '../dto/create-floor.dto';
import { CreateUnitDto } from '../dto/create-unit.dto';
import { UpdateUnitDto } from '../dto/update-unit.dto';
import { InventorySearchDto } from '../dto/inventory-search.dto';
import { UnitStatus } from '../enums/unit-status.enum';
import { AuditEventRepository } from '../../../core/auth/repositories/audit-event.repository';
import { AuditEventType } from '../../../core/auth/enums/audit-event-type.enum';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class InventoryService {
    constructor(
        private readonly projectRepo: ProjectRepository,
        private readonly unitRepo: UnitRepository,
        @InjectRepository(Tower)
        private readonly towerRepo: Repository<Tower>,
        @InjectRepository(Floor)
        private readonly floorRepo: Repository<Floor>,
        private readonly auditEventRepo: AuditEventRepository,
    ) {}

    async createTower(dto: CreateTowerDto, userId?: string): Promise<Tower> {
        const project = await this.projectRepo.findById(dto.projectId);
        if (!project) {
            throw new NotFoundException(`Project with ID ${dto.projectId} not found`);
        }

        const existing = await this.towerRepo.findOne({
            where: { projectId: dto.projectId, towerCode: dto.towerCode },
        });
        if (existing) {
            throw new BadRequestException(`Tower with code "${dto.towerCode}" already exists in this project`);
        }

        const tower = new Tower();
        tower.projectId = dto.projectId;
        tower.towerCode = dto.towerCode;
        tower.name = dto.name;
        tower.totalFloors = dto.totalFloors;

        const saved = await this.towerRepo.save(tower);

        await this.logEvent(
            userId,
            'TOWER_CREATED',
            'Tower',
            saved.id,
            null,
            saved,
            uuidv4()
        );

        return saved;
    }

    async createFloor(dto: CreateFloorDto, userId?: string): Promise<Floor> {
        const tower = await this.towerRepo.findOne({
            where: { id: dto.towerId },
        });
        if (!tower) {
            throw new NotFoundException(`Tower with ID ${dto.towerId} not found`);
        }

        const existing = await this.floorRepo.findOne({
            where: { towerId: dto.towerId, floorNumber: dto.floorNumber },
        });
        if (existing) {
            throw new BadRequestException(`Floor number ${dto.floorNumber} already exists in this tower`);
        }

        if (dto.floorNumber > tower.totalFloors || dto.floorNumber < 0) {
            throw new BadRequestException(`Floor number exceeds tower limits (0 - ${tower.totalFloors})`);
        }

        const floor = new Floor();
        floor.towerId = dto.towerId;
        floor.floorNumber = dto.floorNumber;

        const saved = await this.floorRepo.save(floor);

        await this.logEvent(
            userId,
            'FLOOR_CREATED',
            'Floor',
            saved.id,
            null,
            saved,
            uuidv4()
        );

        return saved;
    }

    async createUnit(dto: CreateUnitDto, userId?: string): Promise<Unit> {
        const project = await this.projectRepo.findById(dto.projectId);
        if (!project) {
            throw new NotFoundException(`Project with ID ${dto.projectId} not found`);
        }

        const tower = await this.towerRepo.findOne({
            where: { id: dto.towerId, projectId: dto.projectId },
        });
        if (!tower) {
            throw new NotFoundException(`Tower with ID ${dto.towerId} not found in project ${dto.projectId}`);
        }

        const floor = await this.floorRepo.findOne({
            where: { id: dto.floorId, towerId: dto.towerId },
        });
        if (!floor) {
            throw new NotFoundException(`Floor with ID ${dto.floorId} not found in tower ${dto.towerId}`);
        }

        const existing = await this.unitRepo.search({ unitNumber: dto.unitNumber, floorId: dto.floorId } as any);
        if (existing.length > 0) {
            throw new BadRequestException(`Unit number "${dto.unitNumber}" already exists on this floor`);
        }

        const unit = new Unit();
        unit.projectId = dto.projectId;
        unit.towerId = dto.towerId;
        unit.floorId = dto.floorId;
        unit.unitNumber = dto.unitNumber;
        unit.unitType = dto.unitType;
        unit.carpetArea = dto.carpetArea;
        unit.builtUpArea = dto.builtUpArea;
        unit.superBuiltUpArea = dto.superBuiltUpArea;
        unit.basePrice = dto.basePrice;
        if (dto.status) unit.status = dto.status;
        if (dto.isCornerUnit !== undefined) unit.isCornerUnit = dto.isCornerUnit;
        if (dto.isGardenFacing !== undefined) unit.isGardenFacing = dto.isGardenFacing;
        if (dto.isRoadFacing !== undefined) unit.isRoadFacing = dto.isRoadFacing;
        unit.metadata = dto.metadata;

        const saved = await this.unitRepo.save(unit);

        await this.logEvent(
            userId,
            'UNIT_CREATED',
            'Unit',
            saved.id,
            null,
            saved,
            uuidv4()
        );

        return saved;
    }

    async updateUnit(id: string, dto: UpdateUnitDto, userId?: string): Promise<Unit> {
        const unit = await this.unitRepo.findById(id);
        if (!unit) {
            throw new NotFoundException(`Unit with ID ${id} not found`);
        }

        const beforeState = { ...unit };

        if (dto.unitNumber !== undefined) unit.unitNumber = dto.unitNumber;
        if (dto.unitType !== undefined) unit.unitType = dto.unitType;
        if (dto.carpetArea !== undefined) unit.carpetArea = dto.carpetArea;
        if (dto.builtUpArea !== undefined) unit.builtUpArea = dto.builtUpArea;
        if (dto.superBuiltUpArea !== undefined) unit.superBuiltUpArea = dto.superBuiltUpArea;
        if (dto.basePrice !== undefined) unit.basePrice = dto.basePrice;
        if (dto.status !== undefined) unit.status = dto.status;
        if (dto.isCornerUnit !== undefined) unit.isCornerUnit = dto.isCornerUnit;
        if (dto.isGardenFacing !== undefined) unit.isGardenFacing = dto.isGardenFacing;
        if (dto.isRoadFacing !== undefined) unit.isRoadFacing = dto.isRoadFacing;
        if (dto.metadata !== undefined) unit.metadata = dto.metadata;

        const saved = await this.unitRepo.save(unit);

        await this.logEvent(
            userId,
            'UNIT_UPDATED',
            'Unit',
            saved.id,
            beforeState,
            saved,
            uuidv4()
        );

        return saved;
    }

    async changeUnitStatus(
        id: string,
        status: UnitStatus,
        userId?: string,
        manager?: EntityManager,
    ): Promise<Unit> {
        let unit: Unit | null;
        if (manager) {
            unit = await manager.getRepository(Unit).findOne({ where: { id } });
        } else {
            unit = await this.unitRepo.findById(id);
        }

        if (!unit) {
            throw new NotFoundException(`Unit with ID ${id} not found`);
        }

        const beforeState = { ...unit };
        unit.status = status;

        const saved = manager
            ? await manager.getRepository(Unit).save(unit)
            : await this.unitRepo.save(unit);

        await this.logEvent(
            userId,
            'UNIT_STATUS_CHANGED',
            'Unit',
            saved.id,
            beforeState,
            saved,
            uuidv4(),
            manager
        );

        return saved;
    }

    async searchInventory(filters: InventorySearchDto): Promise<{ items: Unit[]; total: number }> {
        return this.unitRepo.paginate(filters);
    }

    private async logEvent(
        userId: string | undefined,
        action: string,
        entityType: string,
        entityId: string,
        beforeState: any,
        afterState: any,
        correlationId: string,
        manager?: EntityManager
    ) {
        try {
            const event = {
                eventType: AuditEventType.CRM_EVENT,
                module: 'CRM',
                action,
                entityType,
                entityId,
                userId,
                correlationId,
                metadata: {
                    beforeState,
                    afterState,
                    timestamp: new Date().toISOString(),
                },
            };

            if (manager) {
                await manager.save('AuditEvent', event);
            } else {
                await this.auditEventRepo.save(event as any);
            }
        } catch (err) {
            // Suppress error
        }
    }
}
