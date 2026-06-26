import { Controller, Post, Get, Patch, Delete, Body, Param, Query, Req, UseGuards, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { Request } from 'express';
import { LeadsService } from '../services/leads.service';
import { CreateLeadDto } from '../dto/create-lead.dto';
import { UpdateLeadDto } from '../dto/update-lead.dto';
import { LeadSearchDto } from '../dto/lead-search.dto';
import { Lead } from '../entities/lead.entity';
import { LeadNote } from '../entities/lead-note.entity';
import { LeadStatus } from '../enums/lead-status.enum';
import { LeadSource } from '../enums/lead-source.enum';
import { JwtAuthGuard } from '../../../core/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../../core/auth/guards/permissions.guard';
import { Permissions } from '../../../core/auth/decorators/permissions.decorator';

@ApiTags('Leads')
@Controller({ path: 'leads', version: '1' })
@UseGuards(JwtAuthGuard, PermissionsGuard)
@ApiBearerAuth()
export class LeadsController {
    constructor(private readonly leadsService: LeadsService) {}

    @Post()
    @Permissions('leads:create')
    @ApiOperation({
        summary: 'Create Lead',
        description: 'Requires leads:create permission'
    })
    @ApiResponse({ status: HttpStatus.CREATED, description: 'Lead created successfully.' })
    async createLead(@Body() dto: CreateLeadDto, @Req() req: Request): Promise<Lead> {
        const userId = (req.user as any)?.sub;
        return this.leadsService.createLead(dto, userId);
    }

    @Get()
    @Permissions('leads:read')
    @ApiOperation({
        summary: 'Search Leads',
        description: 'Requires leads:read permission'
    })
    @ApiQuery({ name: 'email', required: false })
    @ApiQuery({ name: 'phone', required: false })
    @ApiQuery({ name: 'source', enum: LeadSource, required: false })
    @ApiQuery({ name: 'status', enum: LeadStatus, required: false })
    @ApiQuery({ name: 'assignedToUserId', required: false })
    @ApiQuery({ name: 'leadOwnerId', required: false })
    @ApiQuery({ name: 'page', required: false })
    @ApiQuery({ name: 'limit', required: false })
    @ApiResponse({ status: HttpStatus.OK, description: 'Search and paginate active leads.' })
    async searchLeads(@Query() filters: LeadSearchDto): Promise<{ items: Lead[]; total: number }> {
        return this.leadsService.searchLeads(filters);
    }

    @Get(':id')
    @Permissions('leads:read')
    @ApiOperation({
        summary: 'Get Lead Details',
        description: 'Requires leads:read permission'
    })
    @ApiResponse({ status: HttpStatus.OK, description: 'Lead details retrieved.' })
    @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Lead not found.' })
    async getLead(@Param('id') id: string): Promise<Lead> {
        return this.leadsService.getLead(id);
    }

    @Patch(':id')
    @Permissions('leads:update')
    @ApiOperation({
        summary: 'Update Lead',
        description: 'Requires leads:update permission'
    })
    @ApiResponse({ status: HttpStatus.OK, description: 'Lead updated successfully.' })
    @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Lead not found.' })
    async updateLead(
        @Param('id') id: string,
        @Body() dto: UpdateLeadDto,
        @Req() req: Request
    ): Promise<Lead> {
        const userId = (req.user as any)?.sub;
        return this.leadsService.updateLead(id, dto, userId);
    }

    @Delete(':id')
    @Permissions('leads:delete')
    @ApiOperation({
        summary: 'Delete Lead',
        description: 'Requires leads:delete permission'
    })
    @ApiResponse({ status: HttpStatus.OK, description: 'Lead soft-deleted successfully.' })
    @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Lead not found.' })
    async deleteLead(@Param('id') id: string, @Req() req: Request): Promise<void> {
        const userId = (req.user as any)?.sub;
        await this.leadsService.deleteLead(id, userId);
    }

    @Post(':id/status')
    @Permissions('leads:assign', 'leads:update')
    @ApiOperation({
        summary: 'Change Lead Status',
        description: 'Requires leads:assign and leads:update permissions'
    })
    @ApiResponse({ status: HttpStatus.OK, description: 'Lead status changed successfully.' })
    @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Invalid transition.' })
    async changeStatus(
        @Param('id') id: string,
        @Body('status') status: LeadStatus,
        @Req() req: Request
    ): Promise<Lead> {
        const userId = (req.user as any)?.sub;
        return this.leadsService.changeLeadStatus(id, status, userId);
    }

    @Post(':id/notes')
    @Permissions('leads:notes')
    @ApiOperation({
        summary: 'Add Lead Note',
        description: 'Requires leads:notes permission'
    })
    @ApiResponse({ status: HttpStatus.CREATED, description: 'Lead note added successfully.' })
    async addNote(
        @Param('id') id: string,
        @Body('note') note: string,
        @Req() req: Request
    ): Promise<LeadNote> {
        const userId = (req.user as any)?.sub;
        return this.leadsService.addLeadNote(id, note, userId);
    }

    @Get(':id/notes')
    @Permissions('leads:notes')
    @ApiOperation({
        summary: 'Get Lead Notes',
        description: 'Requires leads:notes permission'
    })
    @ApiResponse({ status: HttpStatus.OK, description: 'Retrieve lead notes list.' })
    async getNotes(@Param('id') id: string): Promise<LeadNote[]> {
        return this.leadsService.getLeadNotes(id);
    }
}
