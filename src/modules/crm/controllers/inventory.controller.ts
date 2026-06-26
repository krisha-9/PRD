import { Controller, Post, Get, Patch, Body, Param, Query, Req, UseGuards, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { Request } from 'express';
import { InventoryService } from '../services/inventory.service';
import { CreateTowerDto } from '../dto/create-tower.dto';
import { CreateFloorDto } from '../dto/create-floor.dto';
import { CreateUnitDto } from '../dto/create-unit.dto';
import { UpdateUnitDto } from '../dto/update-unit.dto';
import { InventorySearchDto } from '../dto/inventory-search.dto';
import { Tower } from '../entities/tower.entity';
import { Floor } from '../entities/floor.entity';
import { Unit } from '../entities/unit.entity';
import { JwtAuthGuard } from '../../../core/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../../core/auth/guards/permissions.guard';
import { Permissions } from '../../../core/auth/decorators/permissions.decorator';

@ApiTags('Inventory')
@Controller({ path: 'inventory', version: '1' })
@UseGuards(JwtAuthGuard, PermissionsGuard)
@ApiBearerAuth()
export class InventoryController {
    constructor(private readonly inventoryService: InventoryService) {}

    @Post('towers')
    @Permissions('inventory:create')
    @ApiOperation({
        summary: 'Create Tower',
        description: 'Requires inventory:create permission'
    })
    @ApiResponse({ status: HttpStatus.CREATED, description: 'Tower created.' })
    async createTower(@Body() dto: CreateTowerDto, @Req() req: Request): Promise<Tower> {
        const userId = (req.user as any)?.sub;
        return this.inventoryService.createTower(dto, userId);
    }

    @Post('floors')
    @Permissions('inventory:create')
    @ApiOperation({
        summary: 'Create Floor',
        description: 'Requires inventory:create permission'
    })
    @ApiResponse({ status: HttpStatus.CREATED, description: 'Floor created.' })
    async createFloor(@Body() dto: CreateFloorDto, @Req() req: Request): Promise<Floor> {
        const userId = (req.user as any)?.sub;
        return this.inventoryService.createFloor(dto, userId);
    }

    @Post('units')
    @Permissions('inventory:create')
    @ApiOperation({
        summary: 'Create Unit',
        description: 'Requires inventory:create permission'
    })
    @ApiResponse({ status: HttpStatus.CREATED, description: 'Unit created.' })
    async createUnit(@Body() dto: CreateUnitDto, @Req() req: Request): Promise<Unit> {
        const userId = (req.user as any)?.sub;
        return this.inventoryService.createUnit(dto, userId);
    }

    @Patch('units/:id')
    @Permissions('inventory:update')
    @ApiOperation({
        summary: 'Update Unit',
        description: 'Requires inventory:update permission'
    })
    @ApiResponse({ status: HttpStatus.OK, description: 'Unit updated.' })
    async updateUnit(
        @Param('id') id: string,
        @Body() dto: UpdateUnitDto,
        @Req() req: Request
    ): Promise<Unit> {
        const userId = (req.user as any)?.sub;
        return this.inventoryService.updateUnit(id, dto, userId);
    }

    @Get('units')
    @Permissions('inventory:read')
    @ApiOperation({
        summary: 'Search Inventory Units',
        description: 'Requires inventory:read permission'
    })
    @ApiResponse({ status: HttpStatus.OK, description: 'Inventory units retrieved.' })
    async searchInventory(@Query() filters: InventorySearchDto): Promise<{ items: Unit[]; total: number }> {
        return this.inventoryService.searchInventory(filters);
    }
}
