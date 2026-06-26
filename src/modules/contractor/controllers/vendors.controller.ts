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
    NotFoundException,
} from '@nestjs/common';
import {
    ApiTags,
    ApiOperation,
    ApiResponse,
    ApiBearerAuth,
    ApiParam,
    ApiQuery,
} from '@nestjs/swagger';
import { Request } from 'express';
import { VendorsService } from '../services/vendors.service';
import { CreateVendorDto } from '../dto/create-vendor.dto';
import { UpdateVendorDto } from '../dto/update-vendor.dto';
import { VendorSearchDto } from '../dto/vendor-search.dto';
import { Vendor } from '../../finance/entities/vendor.entity';
import { JwtAuthGuard } from '../../../core/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../../core/auth/guards/permissions.guard';
import { Permissions } from '../../../core/auth/decorators/permissions.decorator';

/**
 * REST API Controller governing Vendor Management operations.
 * 
 * ## Vendor Onboarding
 * Allows coordinators to onboard new vendor company accounts, capturing GSTIN/PAN details, bank details,
 * and initially setting them as inactive/non-compliant.
 *
 * ## Compliance Lifecycle
 * Tracks required document completions and validation state checks required for release gates.
 *
 * ## Suspension/Blacklisting
 * Admin endpoints to update active status when vendor accounts violate safety or compliance terms.
 *
 * ## Search APIs
 * High-performance filters routing to read replicas or search indexes.
 *
 * ## Enterprise RBAC
 * All endpoints are guarded with standard JWT and Permissions checks ensuring secure access.
 */
@ApiTags('Contractor - Vendors')
@Controller('contractor/vendors')
@UseGuards(JwtAuthGuard, PermissionsGuard)
@ApiBearerAuth()
export class VendorsController {
    constructor(private readonly vendorsService: VendorsService) {}

    @Post()
    @Permissions('vendors:create')
    @ApiOperation({
        summary: 'Onboard a new Vendor',
        description: 'Creates a new vendor profile in active state. Requires vendors:create permission.',
    })
    @ApiResponse({ status: HttpStatus.CREATED, description: 'Vendor successfully onboarded.', type: Vendor })
    @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Unique validation constraint failure (GST/PAN/Email).' })
    async createVendor(
        @Body() dto: CreateVendorDto,
        @Req() req: Request,
    ): Promise<Vendor> {
        const userId = (req.user as any)?.sub;
        const ipAddress = req.ip;
        const userAgent = req.headers['user-agent'];
        return this.vendorsService.createVendor(dto, userId, ipAddress, userAgent);
    }

    @Patch(':id')
    @Permissions('vendors:update')
    @ApiOperation({
        summary: 'Update Vendor Profile details',
        description: 'Modifies profile details of a vendor. Requires vendors:update permission.',
    })
    @ApiParam({ name: 'id', description: 'Vendor UUID' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Vendor profile updated successfully.', type: Vendor })
    @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Vendor not found.' })
    async updateVendor(
        @Param('id') id: string,
        @Body() dto: UpdateVendorDto,
        @Req() req: Request,
    ): Promise<Vendor> {
        const userId = (req.user as any)?.sub;
        const ipAddress = req.ip;
        const userAgent = req.headers['user-agent'];
        return this.vendorsService.updateVendor(id, dto, userId, ipAddress, userAgent);
    }

    @Get()
    @Permissions('vendors:read')
    @ApiOperation({
        summary: 'Query and Search Vendors',
        description: 'Paginated search API with extensive filters. Requires vendors:read permission.',
    })
    @ApiResponse({ status: HttpStatus.OK, description: 'Search results retrieved successfully.' })
    async getVendors(@Query() filters: VendorSearchDto) {
        return this.vendorsService.paginate(filters);
    }

    @Get(':id')
    @Permissions('vendors:read')
    @ApiOperation({
        summary: 'Get Vendor details by ID',
        description: 'Retrieves a single vendor profile. Requires vendors:read permission.',
    })
    @ApiParam({ name: 'id', description: 'Vendor UUID' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Vendor record retrieved successfully.', type: Vendor })
    @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Vendor not found.' })
    async getVendorById(@Param('id') id: string): Promise<Vendor> {
        return this.vendorsService.findVendor(id);
    }

    @Get('code/:vendorCode')
    @Permissions('vendors:read')
    @ApiOperation({
        summary: 'Get Vendor details by Vendor Code',
        description: 'Looks up a vendor profile by code name. Requires vendors:read permission.',
    })
    @ApiParam({ name: 'vendorCode', description: 'Vendor Code (e.g. VEN-2026-000001)' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Vendor record retrieved successfully.', type: Vendor })
    @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Vendor not found.' })
    async getVendorByCode(@Param('vendorCode') vendorCode: string): Promise<Vendor> {
        return this.vendorsService.findByVendorCode(vendorCode);
    }

    @Patch(':id/suspend')
    @Permissions('vendors:update')
    @ApiOperation({
        summary: 'Suspend Vendor',
        description: 'Puts vendor status to SUSPENDED. Requires vendors:update permission.',
    })
    @ApiParam({ name: 'id', description: 'Vendor UUID' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Vendor status changed to SUSPENDED successfully.', type: Vendor })
    @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Vendor not found.' })
    async suspendVendor(
        @Param('id') id: string,
        @Body() body: { reason: string },
        @Req() req: Request,
    ): Promise<Vendor> {
        const userId = (req.user as any)?.sub;
        const ipAddress = req.ip;
        const userAgent = req.headers['user-agent'];
        return this.vendorsService.suspendVendor(id, body.reason, userId, ipAddress, userAgent);
    }

    @Patch(':id/blacklist')
    @Permissions('vendors:update')
    @ApiOperation({
        summary: 'Blacklist Vendor',
        description: 'Puts vendor status to BLACKLISTED. Requires vendors:update permission.',
    })
    @ApiParam({ name: 'id', description: 'Vendor UUID' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Vendor status changed to BLACKLISTED successfully.', type: Vendor })
    @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Vendor not found.' })
    async blacklistVendor(
        @Param('id') id: string,
        @Body() body: { reason: string },
        @Req() req: Request,
    ): Promise<Vendor> {
        const userId = (req.user as any)?.sub;
        const ipAddress = req.ip;
        const userAgent = req.headers['user-agent'];
        return this.vendorsService.blacklistVendor(id, body.reason, userId, ipAddress, userAgent);
    }

    @Patch(':id/activate')
    @Permissions('vendors:update')
    @ApiOperation({
        summary: 'Activate Vendor',
        description: 'Changes vendor status back to ACTIVE. Requires vendors:update permission.',
    })
    @ApiParam({ name: 'id', description: 'Vendor UUID' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Vendor status changed to ACTIVE successfully.', type: Vendor })
    @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Vendor not found.' })
    async activateVendor(
        @Param('id') id: string,
        @Body() body: { reason: string },
        @Req() req: Request,
    ): Promise<Vendor> {
        const userId = (req.user as any)?.sub;
        const ipAddress = req.ip;
        const userAgent = req.headers['user-agent'];
        return this.vendorsService.activateVendor(id, body.reason, userId, ipAddress, userAgent);
    }

    @Delete(':id')
    @Permissions('vendors:delete')
    @ApiOperation({
        summary: 'Soft Delete Vendor',
        description: 'Marks a vendor as soft-deleted. Requires vendors:delete permission.',
    })
    @ApiParam({ name: 'id', description: 'Vendor UUID' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Vendor successfully deleted.' })
    @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Vendor not found.' })
    async deleteVendor(
        @Param('id') id: string,
        @Req() req: Request,
    ): Promise<void> {
        const userId = (req.user as any)?.sub;
        return this.vendorsService.deleteVendor(id, userId);
    }
}
