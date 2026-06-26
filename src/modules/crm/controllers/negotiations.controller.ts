import { Controller, Post, Get, Patch, Body, Param, Query, Req, UseGuards, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { Request } from 'express';
import { NegotiationsService } from '../services/negotiations.service';
import { CreateNegotiationDto } from '../dto/create-negotiation.dto';
import { UpdateNegotiationDto } from '../dto/update-negotiation.dto';
import { NegotiationSearchDto } from '../dto/negotiation-search.dto';
import { Negotiation } from '../entities/negotiation.entity';
import { NegotiationHistory } from '../entities/negotiation-history.entity';
import { NegotiationStatus } from '../enums/negotiation-status.enum';
import { JwtAuthGuard } from '../../../core/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../../core/auth/guards/permissions.guard';
import { Permissions } from '../../../core/auth/decorators/permissions.decorator';

@ApiTags('Negotiations')
@Controller({ path: 'negotiations', version: '1' })
@UseGuards(JwtAuthGuard, PermissionsGuard)
@ApiBearerAuth()
export class NegotiationsController {
    constructor(private readonly negotiationsService: NegotiationsService) {}

    @Post()
    @Permissions('negotiations:create')
    @ApiOperation({
        summary: 'Create Negotiation',
        description: 'Requires negotiations:create permission'
    })
    @ApiResponse({ status: HttpStatus.CREATED, description: 'Negotiation created successfully.' })
    async create(@Body() dto: CreateNegotiationDto, @Req() req: Request): Promise<Negotiation> {
        const userId = (req.user as any)?.sub;
        return this.negotiationsService.createNegotiation(dto, userId);
    }

    @Get()
    @Permissions('negotiations:read')
    @ApiOperation({
        summary: 'Search Negotiations',
        description: 'Requires negotiations:read permission'
    })
    @ApiQuery({ name: 'leadId', required: false })
    @ApiQuery({ name: 'assignedUserId', required: false })
    @ApiQuery({ name: 'status', enum: NegotiationStatus, required: false })
    @ApiQuery({ name: 'page', required: false })
    @ApiQuery({ name: 'limit', required: false })
    @ApiResponse({ status: HttpStatus.OK, description: 'Search results returned.' })
    async search(@Query() filters: NegotiationSearchDto): Promise<{ items: Negotiation[]; total: number }> {
        return this.negotiationsService.searchNegotiations(filters);
    }

    @Get(':id')
    @Permissions('negotiations:read')
    @ApiOperation({
        summary: 'Get Negotiation Details',
        description: 'Requires negotiations:read permission'
    })
    @ApiResponse({ status: HttpStatus.OK, description: 'Negotiation retrieved.' })
    @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Negotiation not found.' })
    async getOne(@Param('id') id: string): Promise<Negotiation> {
        return this.negotiationsService.getNegotiation(id);
    }

    @Patch(':id')
    @Permissions('negotiations:update')
    @ApiOperation({
        summary: 'Update Negotiation',
        description: 'Requires negotiations:update permission'
    })
    @ApiResponse({ status: HttpStatus.OK, description: 'Negotiation updated.' })
    @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Invalid updates or state.' })
    @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Negotiation not found.' })
    async update(
        @Param('id') id: string,
        @Body() dto: UpdateNegotiationDto,
        @Req() req: Request
    ): Promise<Negotiation> {
        const userId = (req.user as any)?.sub;
        return this.negotiationsService.updateNegotiation(id, dto, userId);
    }

    @Post(':id/share-offer')
    @Permissions('negotiations:update')
    @ApiOperation({
        summary: 'Share Offer',
        description: 'Requires negotiations:update permission'
    })
    @ApiResponse({ status: HttpStatus.OK, description: 'Offer status updated to shared.' })
    @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Invalid transition.' })
    async shareOffer(@Param('id') id: string, @Req() req: Request): Promise<Negotiation> {
        const userId = (req.user as any)?.sub;
        return this.negotiationsService.shareOffer(id, userId);
    }

    @Post(':id/accept')
    @Permissions('negotiations:update')
    @ApiOperation({
        summary: 'Accept Offer',
        description: 'Requires negotiations:update permission'
    })
    @ApiResponse({ status: HttpStatus.OK, description: 'Offer accepted.' })
    @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Invalid transition.' })
    async accept(@Param('id') id: string, @Req() req: Request): Promise<Negotiation> {
        const userId = (req.user as any)?.sub;
        return this.negotiationsService.acceptOffer(id, userId);
    }

    @Post(':id/reject')
    @Permissions('negotiations:update')
    @ApiOperation({
        summary: 'Reject Offer',
        description: 'Requires negotiations:update permission'
    })
    @ApiResponse({ status: HttpStatus.OK, description: 'Offer rejected.' })
    @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Invalid transition.' })
    async reject(@Param('id') id: string, @Req() req: Request): Promise<Negotiation> {
        const userId = (req.user as any)?.sub;
        return this.negotiationsService.rejectOffer(id, userId);
    }

    @Post(':id/close')
    @Permissions('negotiations:update')
    @ApiOperation({
        summary: 'Close Negotiation',
        description: 'Requires negotiations:update permission'
    })
    @ApiResponse({ status: HttpStatus.OK, description: 'Negotiation closed.' })
    @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Invalid transition.' })
    async close(@Param('id') id: string, @Req() req: Request): Promise<Negotiation> {
        const userId = (req.user as any)?.sub;
        return this.negotiationsService.closeNegotiation(id, userId);
    }

    @Get(':id/history')
    @Permissions('negotiations:read')
    @ApiOperation({
        summary: 'Get Negotiation History',
        description: 'Requires negotiations:read permission'
    })
    @ApiResponse({ status: HttpStatus.OK, description: 'History list retrieved.' })
    async getHistory(@Param('id') id: string): Promise<NegotiationHistory[]> {
        return this.negotiationsService.getHistory(id);
    }
}
