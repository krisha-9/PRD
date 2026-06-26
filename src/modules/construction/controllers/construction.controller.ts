import { Controller, Post, Put, Body, Param, UseGuards, Req, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { ConstructionService } from '../services/construction.service';
import { CreateMilestoneDto } from '../dto/create-milestone.dto';
import { UpdateMilestoneDto } from '../dto/update-milestone.dto';
import { RecordProgressLogDto } from '../dto/record-progress-log.dto';
import { ApproveProgressLogDto } from '../dto/approve-progress-log.dto';
import { RecordConsumptionDto } from '../dto/record-consumption.dto';
import { JwtAuthGuard } from '../../../core/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../../core/auth/guards/permissions.guard';
import { Permissions } from '../../../core/auth/decorators/permissions.decorator';
import { CurrentUser } from '../../../core/auth/decorators/current-user.decorator';

@ApiTags('Construction')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('construction')
export class ConstructionController {
    constructor(private readonly constructionService: ConstructionService) {}

    @Post('milestones')
    @Permissions('construction:create')
    @ApiOperation({ summary: 'Create a new construction milestone' })
    @ApiResponse({ status: HttpStatus.CREATED, description: 'Milestone created successfully.' })
    async createMilestone(
        @Body() dto: CreateMilestoneDto,
        @CurrentUser() user: any,
        @Req() req: any
    ) {
        return this.constructionService.createMilestone(dto, user?.sub, req?.headers?.['x-correlation-id']);
    }

    @Put('milestones/:id')
    @Permissions('construction:update')
    @ApiOperation({ summary: 'Update an existing milestone' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Milestone updated successfully.' })
    async updateMilestone(
        @Param('id') id: string,
        @Body() dto: UpdateMilestoneDto,
        @CurrentUser() user: any,
        @Req() req: any
    ) {
        return this.constructionService.updateMilestone(id, dto, user?.sub, req?.headers?.['x-correlation-id']);
    }

    @Post('milestones/:id/progress')
    @Permissions('construction:create')
    @ApiOperation({ summary: 'Record milestone progress log' })
    @ApiResponse({ status: HttpStatus.CREATED, description: 'Progress log recorded.' })
    async recordProgressLog(
        @Param('id') id: string,
        @Body() dto: RecordProgressLogDto,
        @CurrentUser() user: any,
        @Req() req: any
    ) {
        return this.constructionService.recordProgressLog(id, dto, user?.sub, req?.headers?.['x-correlation-id']);
    }

    @Post('progress/:logId/approve')
    @Permissions('construction:approve')
    @ApiOperation({ summary: 'Approve a progress log' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Progress log approved.' })
    async approveProgress(
        @Param('logId') logId: string,
        @Body() dto: ApproveProgressLogDto,
        @CurrentUser() user: any,
        @Req() req: any
    ) {
        return this.constructionService.approveProgressLog(logId, dto, user?.sub, req?.headers?.['x-correlation-id']);
    }

    @Post('progress/:logId/reject')
    @Permissions('construction:approve')
    @ApiOperation({ summary: 'Reject a progress log' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Progress log rejected.' })
    async rejectProgress(
        @Param('logId') logId: string,
        @Body() dto: ApproveProgressLogDto,
        @CurrentUser() user: any,
        @Req() req: any
    ) {
        return this.constructionService.rejectProgressLog(logId, dto, user?.sub, req?.headers?.['x-correlation-id']);
    }

    @Post('consumption')
    @Permissions('construction:create')
    @ApiOperation({ summary: 'Record material consumption on site' })
    @ApiResponse({ status: HttpStatus.CREATED, description: 'Consumption recorded.' })
    async recordConsumption(
        @Body() dto: RecordConsumptionDto,
        @CurrentUser() user: any,
        @Req() req: any
    ) {
        return this.constructionService.recordMaterialConsumption(dto, user?.sub, req?.headers?.['x-correlation-id']);
    }
}
