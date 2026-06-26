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
import { PropertyService } from '../services/property.service';
import { CreatePropertyDto } from '../dto/create-property.dto';
import { UpdatePropertyDto } from '../dto/update-property.dto';
import { PropertySearchDto } from '../dto/property-search.dto';
import { Property } from '../entities/property.entity';
import { JwtAuthGuard } from '../../../core/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../../core/auth/guards/permissions.guard';
import { Permissions } from '../../../core/auth/decorators/permissions.decorator';

/**
 * REST API Controller governing Property Management operations.
 * Handles property handover records, lifecycle statuses, and audit tracing.
 */
@ApiTags('Property - Properties')
@Controller('property/properties')
@UseGuards(JwtAuthGuard, PermissionsGuard)
@ApiBearerAuth()
export class PropertiesController {
    constructor(private readonly propertyService: PropertyService) {}

    @Post()
    @Permissions('properties:create')
    @ApiOperation({
        summary: 'Onboard a new Property',
        description: 'Creates a new property post-handover. Requires properties:create permission.',
    })
    @ApiResponse({ status: HttpStatus.CREATED, description: 'Property successfully onboarded.', type: Property })
    @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Validation or uniqueness failure (e.g. duplicate propertyCode).' })
    async createProperty(
        @Body() dto: CreatePropertyDto,
        @Req() req: Request,
    ): Promise<Property> {
        const userId = (req.user as any)?.sub;
        const ipAddress = req.ip;
        const userAgent = req.headers['user-agent'];
        return this.propertyService.createProperty(dto, userId, ipAddress, userAgent);
    }

    @Patch(':id')
    @Permissions('properties:update')
    @ApiOperation({
        summary: 'Update Property details',
        description: 'Modifies property information and handles ownership change records. Requires properties:update permission.',
    })
    @ApiParam({ name: 'id', description: 'Property UUID' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Property details updated successfully.', type: Property })
    @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Property not found.' })
    async updateProperty(
        @Param('id') id: string,
        @Body() dto: UpdatePropertyDto,
        @Req() req: Request,
    ): Promise<Property> {
        const userId = (req.user as any)?.sub;
        const ipAddress = req.ip;
        const userAgent = req.headers['user-agent'];
        return this.propertyService.updateProperty(id, dto, userId, ipAddress, userAgent);
    }

    @Get()
    @Permissions('properties:read')
    @ApiOperation({
        summary: 'Query and Search Properties',
        description: 'Paginated search with filters. Requires properties:read permission.',
    })
    @ApiResponse({ status: HttpStatus.OK, description: 'Properties list retrieved successfully.' })
    async getProperties(@Query() filters: PropertySearchDto) {
        return this.propertyService.paginate(filters);
    }

    @Get(':id')
    @Permissions('properties:read')
    @ApiOperation({
        summary: 'Get Property details by ID',
        description: 'Retrieves a single property profile. Requires properties:read permission.',
    })
    @ApiParam({ name: 'id', description: 'Property UUID' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Property record retrieved successfully.', type: Property })
    @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Property not found.' })
    async getPropertyById(@Param('id') id: string): Promise<Property> {
        return this.propertyService.findProperty(id);
    }

    @Get('code/:propertyCode')
    @Permissions('properties:read')
    @ApiOperation({
        summary: 'Get Property details by Property Code',
        description: 'Retrieves a property record by its code identifier. Requires properties:read permission.',
    })
    @ApiParam({ name: 'propertyCode', description: 'Property Code (e.g. PROP-2026-0001)' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Property record retrieved successfully.', type: Property })
    @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Property not found.' })
    async getPropertyByCode(@Param('propertyCode') propertyCode: string): Promise<Property> {
        return this.propertyService.findByPropertyCode(propertyCode);
    }

    @Delete(':id')
    @Permissions('properties:delete')
    @ApiOperation({
        summary: 'Soft Delete Property',
        description: 'Marks a property record as soft-deleted. Requires properties:delete permission.',
    })
    @ApiParam({ name: 'id', description: 'Property UUID' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Property successfully deleted.' })
    @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Property not found.' })
    async deleteProperty(
        @Param('id') id: string,
        @Req() req: Request,
    ): Promise<void> {
        const userId = (req.user as any)?.sub;
        const ipAddress = req.ip;
        const userAgent = req.headers['user-agent'];
        return this.propertyService.deleteProperty(id, userId, ipAddress, userAgent);
    }
}
