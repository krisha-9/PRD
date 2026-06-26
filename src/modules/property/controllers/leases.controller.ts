import {
    Controller,
    Post,
    Get,
    Patch,
    Delete,
    Body,
    Param,
    Query,
    Req,
    UseGuards,
    HttpStatus,
} from '@nestjs/common';
import {
    ApiTags,
    ApiOperation,
    ApiResponse,
    ApiBearerAuth,
    ApiParam,
} from '@nestjs/swagger';
import { Request } from 'express';
import { LeaseService } from '../services/lease.service';
import { CreateLeaseDto } from '../dto/create-lease.dto';
import { UpdateLeaseDto } from '../dto/update-lease.dto';
import { LeaseSearchDto } from '../dto/lease-search.dto';
import { LeaseAgreement } from '../entities/lease-agreement.entity';
import { JwtAuthGuard } from '../../../core/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../../core/auth/guards/permissions.guard';
import { Permissions } from '../../../core/auth/decorators/permissions.decorator';

/**
 * REST API Controller governing Lease Management operations.
 * Handles lease agreements, payment terms, early terminations, and audits.
 */
@ApiTags('Property - Leases')
@Controller('property/leases')
@UseGuards(JwtAuthGuard, PermissionsGuard)
@ApiBearerAuth()
export class LeasesController {
    constructor(private readonly leaseService: LeaseService) {}

    @Post()
    @Permissions('leases:create')
    @ApiOperation({
        summary: 'Create a new Lease Agreement',
        description: 'Registers a new lease contract. Requires leases:create permission.',
    })
    @ApiResponse({ status: HttpStatus.CREATED, description: 'Lease successfully created.', type: LeaseAgreement })
    @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Validation or uniqueness failure (e.g. duplicate leaseNumber).' })
    async createLease(
        @Body() dto: CreateLeaseDto,
        @Req() req: Request,
    ): Promise<LeaseAgreement> {
        const userId = (req.user as any)?.sub;
        const ipAddress = req.ip;
        const userAgent = req.headers['user-agent'];
        return this.leaseService.createLease(dto, userId, ipAddress, userAgent);
    }

    @Patch(':id')
    @Permissions('leases:update')
    @ApiOperation({
        summary: 'Update Lease Agreement details',
        description: 'Modifies lease terms, rent amounts, or dates. Requires leases:update permission.',
    })
    @ApiParam({ name: 'id', description: 'Lease UUID' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Lease details updated successfully.', type: LeaseAgreement })
    @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Lease not found.' })
    async updateLease(
        @Param('id') id: string,
        @Body() dto: UpdateLeaseDto,
        @Req() req: Request,
    ): Promise<LeaseAgreement> {
        const userId = (req.user as any)?.sub;
        const ipAddress = req.ip;
        const userAgent = req.headers['user-agent'];
        return this.leaseService.updateLease(id, dto, userId, ipAddress, userAgent);
    }

    @Patch(':id/terminate')
    @Permissions('leases:update')
    @ApiOperation({
        summary: 'Terminate an active Lease early',
        description: 'Changes lease status to TERMINATED and records reasons. Requires leases:update permission.',
    })
    @ApiParam({ name: 'id', description: 'Lease UUID' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Lease terminated successfully.', type: LeaseAgreement })
    @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Lease not found.' })
    async terminateLease(
        @Param('id') id: string,
        @Body() body: { reason: string },
        @Req() req: Request,
    ): Promise<LeaseAgreement> {
        const userId = (req.user as any)?.sub;
        const ipAddress = req.ip;
        const userAgent = req.headers['user-agent'];
        return this.leaseService.terminateLease(id, body.reason, userId, ipAddress, userAgent);
    }

    @Get()
    @Permissions('leases:read')
    @ApiOperation({
        summary: 'Query and Search Lease Agreements',
        description: 'Paginated search with extensive filters. Requires leases:read permission.',
    })
    @ApiResponse({ status: HttpStatus.OK, description: 'Leases list retrieved successfully.' })
    async getLeases(@Query() filters: LeaseSearchDto) {
        return this.leaseService.paginate(filters);
    }

    @Get(':id')
    @Permissions('leases:read')
    @ApiOperation({
        summary: 'Get Lease Agreement details by ID',
        description: 'Retrieves a single lease contract. Requires leases:read permission.',
    })
    @ApiParam({ name: 'id', description: 'Lease UUID' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Lease record retrieved successfully.', type: LeaseAgreement })
    @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Lease not found.' })
    async getLeaseById(@Param('id') id: string): Promise<LeaseAgreement> {
        return this.leaseService.findLease(id);
    }

    @Get('number/:leaseNumber')
    @Permissions('leases:read')
    @ApiOperation({
        summary: 'Get Lease Agreement details by Lease Number',
        description: 'Looks up a lease record by its unique code. Requires leases:read permission.',
    })
    @ApiParam({ name: 'leaseNumber', description: 'Lease Number (e.g. LEASE-2026-000001)' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Lease record retrieved successfully.', type: LeaseAgreement })
    @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Lease not found.' })
    async getLeaseByNumber(@Param('leaseNumber') leaseNumber: string): Promise<LeaseAgreement> {
        return this.leaseService.findByLeaseNumber(leaseNumber);
    }

    @Delete(':id')
    @Permissions('leases:delete')
    @ApiOperation({
        summary: 'Soft Delete Lease Agreement',
        description: 'Marks a lease agreement as soft-deleted. Requires leases:delete permission.',
    })
    @ApiParam({ name: 'id', description: 'Lease UUID' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Lease successfully deleted.' })
    @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Lease not found.' })
    async deleteLease(
        @Param('id') id: string,
        @Req() req: Request,
    ): Promise<void> {
        const userId = (req.user as any)?.sub;
        const ipAddress = req.ip;
        const userAgent = req.headers['user-agent'];
        return this.leaseService.deleteLease(id, userId, ipAddress, userAgent);
    }
}
