import { Controller, Post, Get, Patch, Delete, Body, Param, Query, Req, UseGuards, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { Request } from 'express';
import { PossessionsService } from '../services/possessions.service';
import { HandoverChecklistsService } from '../services/handover-checklists.service';
import { CreatePossessionDto } from '../dto/create-possession.dto';
import { UpdatePossessionDto } from '../dto/update-possession.dto';
import { PossessionSearchDto } from '../dto/possession-search.dto';
import { CreateChecklistDto } from '../dto/create-checklist.dto';
import { UpdateChecklistDto } from '../dto/update-checklist.dto';
import { Possession } from '../entities/possession.entity';
import { PossessionStatus } from '../enums/possession-status.enum';
import { HandoverChecklist } from '../entities/handover-checklist.entity';
import { JwtAuthGuard } from '../../../core/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../../core/auth/guards/permissions.guard';
import { Permissions } from '../../../core/auth/decorators/permissions.decorator';

@ApiTags('Possessions')
@Controller({ path: 'possessions', version: '1' })
@UseGuards(JwtAuthGuard, PermissionsGuard)
@ApiBearerAuth()
export class PossessionsController {
    constructor(
        private readonly possessionsService: PossessionsService,
        private readonly checklistService: HandoverChecklistsService,
    ) {}

    @Post()
    @Permissions('possessions:create')
    @ApiOperation({ summary: 'Create Possession Record', description: 'Requires possessions:create permission' })
    @ApiResponse({ status: HttpStatus.CREATED, description: 'Possession record created.' })
    async create(@Body() dto: CreatePossessionDto, @Req() req: Request): Promise<Possession> {
        const userId = (req.user as any)?.sub;
        return this.possessionsService.createPossession(dto, userId);
    }

    @Get()
    @Permissions('possessions:read')
    @ApiOperation({ summary: 'Search Possessions', description: 'Requires possessions:read permission' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Search results returned.' })
    async search(@Query() filters: PossessionSearchDto): Promise<{ items: Possession[]; total: number }> {
        return this.possessionsService.searchPossessions(filters);
    }

    @Get(':id')
    @Permissions('possessions:read')
    @ApiOperation({ summary: 'Get Possession Record Details', description: 'Requires possessions:read permission' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Possession record retrieved.' })
    async getOne(@Param('id') id: string): Promise<Possession> {
        return this.possessionsService.getPossession(id);
    }

    @Patch(':id')
    @Permissions('possessions:update')
    @ApiOperation({ summary: 'Update Possession Record Details', description: 'Requires possessions:update permission' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Possession record updated.' })
    async update(
        @Param('id') id: string,
        @Body() dto: UpdatePossessionDto,
        @Req() req: Request
    ): Promise<Possession> {
        const userId = (req.user as any)?.sub;
        return this.possessionsService.updatePossession(id, dto, userId);
    }

    @Patch(':id/status')
    @Permissions('possessions:transition')
    @ApiOperation({ summary: 'Transition Possession Status', description: 'Requires possessions:transition permission. Evaluates financial balance, docs, checklist and creates owner.' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Possession status transitioned.' })
    async transitionStatus(
        @Param('id') id: string,
        @Body('status') status: PossessionStatus,
        @Req() req: Request
    ): Promise<Possession> {
        const userId = (req.user as any)?.sub;
        return this.possessionsService.transitionStatus(id, status, userId);
    }

    @Delete(':id')
    @Permissions('possessions:delete')
    @ApiOperation({ summary: 'Delete Possession Record', description: 'Requires possessions:delete permission. Blocks if status is COMPLETED.' })
    @ApiResponse({ status: HttpStatus.NO_CONTENT, description: 'Possession record deleted.' })
    async delete(@Param('id') id: string, @Req() req: Request): Promise<void> {
        const userId = (req.user as any)?.sub;
        await this.possessionsService.deletePossession(id, userId);
    }

    // Nested checklist items operations
    @Post(':possessionId/checklist')
    @Permissions('possessions:checklist')
    @ApiOperation({ summary: 'Add Item to Handover Checklist', description: 'Requires possessions:checklist permission. Blocks if possession is completed unless user is admin.' })
    @ApiResponse({ status: HttpStatus.CREATED, description: 'Checklist item added.' })
    async createChecklistItem(
        @Param('possessionId') possessionId: string,
        @Body() dto: Omit<CreateChecklistDto, 'possessionId'>,
        @Req() req: Request
    ): Promise<HandoverChecklist> {
        const userId = (req.user as any)?.sub;
        const roles = (req.user as any)?.roles || [];
        return this.checklistService.createChecklistItem(
            {
                possessionId,
                checklistItem: dto.checklistItem,
                remarks: dto.remarks,
            },
            userId,
            roles
        );
    }

    @Get(':possessionId/checklist')
    @Permissions('possessions:read')
    @ApiOperation({ summary: 'Get Handover Checklist for Possession', description: 'Requires possessions:read permission' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Checklist items retrieved.' })
    async getChecklist(@Param('possessionId') possessionId: string): Promise<HandoverChecklist[]> {
        return this.checklistService.getChecklistByPossession(possessionId);
    }

    @Patch('checklist/:id')
    @Permissions('possessions:checklist')
    @ApiOperation({ summary: 'Update Completion Status of Checklist Item', description: 'Requires possessions:checklist permission. Blocks if possession is completed unless user is admin.' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Checklist item updated.' })
    async updateChecklistItem(
        @Param('id') id: string,
        @Body() dto: UpdateChecklistDto,
        @Req() req: Request
    ): Promise<HandoverChecklist> {
        const userId = (req.user as any)?.sub;
        const roles = (req.user as any)?.roles || [];
        return this.checklistService.updateChecklistItem(id, dto, userId, roles);
    }

    @Delete('checklist/:id')
    @Permissions('possessions:checklist')
    @ApiOperation({ summary: 'Delete Checklist Item', description: 'Requires possessions:checklist permission. Blocks if possession is completed unless user is admin.' })
    @ApiResponse({ status: HttpStatus.NO_CONTENT, description: 'Checklist item deleted.' })
    async deleteChecklistItem(@Param('id') id: string, @Req() req: Request): Promise<void> {
        const userId = (req.user as any)?.sub;
        const roles = (req.user as any)?.roles || [];
        await this.checklistService.deleteChecklistItem(id, userId, roles);
    }
}
