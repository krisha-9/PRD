import { Controller, Post, Get, Patch, Body, Param, Query, Req, UseGuards, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { Request } from 'express';
import { FollowUpsService } from '../services/follow-ups.service';
import { CreateFollowUpDto } from '../dto/create-follow-up.dto';
import { UpdateFollowUpDto } from '../dto/update-follow-up.dto';
import { FollowUpSearchDto } from '../dto/follow-up-search.dto';
import { CompleteFollowUpDto } from '../dto/complete-follow-up.dto';
import { RescheduleFollowUpDto } from '../dto/reschedule-follow-up.dto';
import { FollowUp } from '../entities/follow-up.entity';
import { FollowUpStatus } from '../enums/follow-up-status.enum';
import { FollowUpType } from '../enums/follow-up-type.enum';
import { JwtAuthGuard } from '../../../core/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../../core/auth/guards/permissions.guard';
import { Permissions } from '../../../core/auth/decorators/permissions.decorator';

@ApiTags('Follow-Ups')
@Controller({ path: 'follow-ups', version: '1' })
@UseGuards(JwtAuthGuard, PermissionsGuard)
@ApiBearerAuth()
export class FollowUpsController {
    constructor(private readonly followUpsService: FollowUpsService) {}

    @Post()
    @Permissions('followups:create')
    @ApiOperation({
        summary: 'Create Follow-Up',
        description: 'Requires followups:create permission'
    })
    @ApiResponse({ status: HttpStatus.CREATED, description: 'Follow-up scheduled successfully.' })
    async create(@Body() dto: CreateFollowUpDto, @Req() req: Request): Promise<FollowUp> {
        const userId = (req.user as any)?.sub;
        return this.followUpsService.createFollowUp(dto, userId);
    }

    @Get()
    @Permissions('followups:read')
    @ApiOperation({
        summary: 'Search Follow-Ups',
        description: 'Requires followups:read permission'
    })
    @ApiQuery({ name: 'leadId', required: false })
    @ApiQuery({ name: 'assignedUserId', required: false })
    @ApiQuery({ name: 'status', enum: FollowUpStatus, required: false })
    @ApiQuery({ name: 'followUpType', enum: FollowUpType, required: false })
    @ApiQuery({ name: 'page', required: false })
    @ApiQuery({ name: 'limit', required: false })
    @ApiResponse({ status: HttpStatus.OK, description: 'List of follow-ups returned.' })
    async search(@Query() filters: FollowUpSearchDto): Promise<{ items: FollowUp[]; total: number }> {
        return this.followUpsService.searchFollowUps(filters);
    }

    @Get(':id')
    @Permissions('followups:read')
    @ApiOperation({
        summary: 'Get Follow-Up Details',
        description: 'Requires followups:read permission'
    })
    @ApiResponse({ status: HttpStatus.OK, description: 'Follow-up details retrieved.' })
    @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Follow-up not found.' })
    async getOne(@Param('id') id: string): Promise<FollowUp> {
        return this.followUpsService.getFollowUp(id);
    }

    @Patch(':id')
    @Permissions('followups:update')
    @ApiOperation({
        summary: 'Update Follow-Up',
        description: 'Requires followups:update permission'
    })
    @ApiResponse({ status: HttpStatus.OK, description: 'Follow-up updated successfully.' })
    @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Invalid updates or state.' })
    @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Follow-up not found.' })
    async update(
        @Param('id') id: string,
        @Body() dto: UpdateFollowUpDto,
        @Req() req: Request
    ): Promise<FollowUp> {
        const userId = (req.user as any)?.sub;
        return this.followUpsService.updateFollowUp(id, dto, userId);
    }

    @Post(':id/complete')
    @Permissions('followups:complete')
    @ApiOperation({
        summary: 'Complete Follow-Up',
        description: 'Requires followups:complete permission'
    })
    @ApiResponse({ status: HttpStatus.OK, description: 'Follow-up marked as completed.' })
    @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Cannot complete non-pending follow-up.' })
    async complete(
        @Param('id') id: string,
        @Body() dto: CompleteFollowUpDto,
        @Req() req: Request
    ): Promise<FollowUp> {
        const userId = (req.user as any)?.sub;
        return this.followUpsService.completeFollowUp(id, dto.outcome, userId);
    }

    @Post(':id/miss')
    @Permissions('followups:update')
    @ApiOperation({
        summary: 'Mark Follow-Up as Missed',
        description: 'Requires followups:update permission'
    })
    @ApiResponse({ status: HttpStatus.OK, description: 'Follow-up marked as missed.' })
    @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Cannot mark non-pending follow-up as missed.' })
    async miss(@Param('id') id: string, @Req() req: Request): Promise<FollowUp> {
        const userId = (req.user as any)?.sub;
        return this.followUpsService.missFollowUp(id, userId);
    }

    @Post(':id/cancel')
    @Permissions('followups:cancel')
    @ApiOperation({
        summary: 'Cancel Follow-Up',
        description: 'Requires followups:cancel permission'
    })
    @ApiResponse({ status: HttpStatus.OK, description: 'Follow-up cancelled.' })
    @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Cannot cancel non-pending follow-up.' })
    async cancel(@Param('id') id: string, @Req() req: Request): Promise<FollowUp> {
        const userId = (req.user as any)?.sub;
        return this.followUpsService.cancelFollowUp(id, userId);
    }

    @Post(':id/reschedule')
    @Permissions('followups:update')
    @ApiOperation({
        summary: 'Reschedule Follow-Up',
        description: 'Requires followups:update permission'
    })
    @ApiResponse({ status: HttpStatus.OK, description: 'Follow-up rescheduled successfully.' })
    @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Cannot reschedule non-pending follow-up.' })
    async reschedule(
        @Param('id') id: string,
        @Body() dto: RescheduleFollowUpDto,
        @Req() req: Request
    ): Promise<FollowUp> {
        const userId = (req.user as any)?.sub;
        return this.followUpsService.rescheduleFollowUp(id, dto.scheduledAt, userId);
    }
}
