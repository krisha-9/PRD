import { Controller, Post, Get, Patch, Body, Param, Query, Req, UseGuards, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { Request } from 'express';
import { SiteVisitsService } from '../services/site-visits.service';
import { CreateSiteVisitDto } from '../dto/create-site-visit.dto';
import { UpdateSiteVisitDto } from '../dto/update-site-visit.dto';
import { SiteVisitSearchDto } from '../dto/site-visit-search.dto';
import { CompleteSiteVisitDto } from '../dto/complete-site-visit.dto';
import { RescheduleSiteVisitDto } from '../dto/reschedule-site-visit.dto';
import { SiteVisit } from '../entities/site-visit.entity';
import { SiteVisitStatus } from '../enums/site-visit-status.enum';
import { JwtAuthGuard } from '../../../core/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../../core/auth/guards/permissions.guard';
import { Permissions } from '../../../core/auth/decorators/permissions.decorator';

@ApiTags('Site-Visits')
@Controller({ path: 'site-visits', version: '1' })
@UseGuards(JwtAuthGuard, PermissionsGuard)
@ApiBearerAuth()
export class SiteVisitsController {
    constructor(private readonly siteVisitsService: SiteVisitsService) {}

    @Post()
    @Permissions('sitevisits:create')
    @ApiOperation({
        summary: 'Schedule Site Visit',
        description: 'Requires sitevisits:create permission'
    })
    @ApiResponse({ status: HttpStatus.CREATED, description: 'Site visit scheduled successfully.' })
    async scheduleVisit(@Body() dto: CreateSiteVisitDto, @Req() req: Request): Promise<SiteVisit> {
        const userId = (req.user as any)?.sub;
        return this.siteVisitsService.scheduleVisit(dto, userId);
    }

    @Get()
    @Permissions('sitevisits:read')
    @ApiOperation({
        summary: 'Search Site Visits',
        description: 'Requires sitevisits:read permission'
    })
    @ApiQuery({ name: 'leadId', required: false })
    @ApiQuery({ name: 'assignedUserId', required: false })
    @ApiQuery({ name: 'status', enum: SiteVisitStatus, required: false })
    @ApiQuery({ name: 'page', required: false })
    @ApiQuery({ name: 'limit', required: false })
    @ApiResponse({ status: HttpStatus.OK, description: 'Search results returned.' })
    async search(@Query() filters: SiteVisitSearchDto): Promise<{ items: SiteVisit[]; total: number }> {
        return this.siteVisitsService.searchVisits(filters);
    }

    @Get(':id')
    @Permissions('sitevisits:read')
    @ApiOperation({
        summary: 'Get Site Visit Details',
        description: 'Requires sitevisits:read permission'
    })
    @ApiResponse({ status: HttpStatus.OK, description: 'Site visit retrieved.' })
    @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Site visit not found.' })
    async getOne(@Param('id') id: string): Promise<SiteVisit> {
        return this.siteVisitsService.getVisit(id);
    }

    @Patch(':id')
    @Permissions('sitevisits:update')
    @ApiOperation({
        summary: 'Update Site Visit',
        description: 'Requires sitevisits:update permission'
    })
    @ApiResponse({ status: HttpStatus.OK, description: 'Site visit updated successfully.' })
    @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Cannot update terminal visit.' })
    @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Site visit not found.' })
    async update(
        @Param('id') id: string,
        @Body() dto: UpdateSiteVisitDto,
        @Req() req: Request
    ): Promise<SiteVisit> {
        const userId = (req.user as any)?.sub;
        return this.siteVisitsService.updateVisit(id, dto, userId);
    }

    @Post(':id/confirm')
    @Permissions('sitevisits:update')
    @ApiOperation({
        summary: 'Confirm Site Visit',
        description: 'Requires sitevisits:update permission'
    })
    @ApiResponse({ status: HttpStatus.OK, description: 'Site visit confirmed.' })
    @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Cannot confirm non-scheduled visit.' })
    async confirm(@Param('id') id: string, @Req() req: Request): Promise<SiteVisit> {
        const userId = (req.user as any)?.sub;
        return this.siteVisitsService.confirmVisit(id, userId);
    }

    @Post(':id/complete')
    @Permissions('sitevisits:complete')
    @ApiOperation({
        summary: 'Complete Site Visit',
        description: 'Requires sitevisits:complete permission'
    })
    @ApiResponse({ status: HttpStatus.OK, description: 'Site visit marked as completed.' })
    @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Cannot complete non-confirmed visit.' })
    async complete(
        @Param('id') id: string,
        @Body() dto: CompleteSiteVisitDto,
        @Req() req: Request
    ): Promise<SiteVisit> {
        const userId = (req.user as any)?.sub;
        return this.siteVisitsService.completeVisit(id, dto, userId);
    }

    @Post(':id/cancel')
    @Permissions('sitevisits:cancel')
    @ApiOperation({
        summary: 'Cancel Site Visit',
        description: 'Requires sitevisits:cancel permission'
    })
    @ApiResponse({ status: HttpStatus.OK, description: 'Site visit cancelled.' })
    @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Cannot cancel terminal visit.' })
    async cancel(@Param('id') id: string, @Req() req: Request): Promise<SiteVisit> {
        const userId = (req.user as any)?.sub;
        return this.siteVisitsService.cancelVisit(id, userId);
    }

    @Post(':id/reschedule')
    @Permissions('sitevisits:update')
    @ApiOperation({
        summary: 'Reschedule Site Visit',
        description: 'Requires sitevisits:update permission'
    })
    @ApiResponse({ status: HttpStatus.OK, description: 'Site visit rescheduled.' })
    @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Cannot reschedule terminal visit.' })
    async reschedule(
        @Param('id') id: string,
        @Body() dto: RescheduleSiteVisitDto,
        @Req() req: Request
    ): Promise<SiteVisit> {
        const userId = (req.user as any)?.sub;
        return this.siteVisitsService.rescheduleVisit(id, dto.visitDate, userId);
    }

    @Post(':id/no-show')
    @Permissions('sitevisits:update')
    @ApiOperation({
        summary: 'Mark Site Visit as No-Show',
        description: 'Requires sitevisits:update permission'
    })
    @ApiResponse({ status: HttpStatus.OK, description: 'Site visit marked as no-show.' })
    @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Cannot mark terminal visit.' })
    async noShow(@Param('id') id: string, @Req() req: Request): Promise<SiteVisit> {
        const userId = (req.user as any)?.sub;
        return this.siteVisitsService.markNoShow(id, userId);
    }
}
