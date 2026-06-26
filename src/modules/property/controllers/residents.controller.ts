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
import { ResidentService } from '../services/resident.service';
import { CreateResidentDto } from '../dto/create-resident.dto';
import { UpdateResidentDto } from '../dto/update-resident.dto';
import { ResidentSearchDto } from '../dto/resident-search.dto';
import { Resident } from '../entities/resident.entity';
import { JwtAuthGuard } from '../../../core/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../../core/auth/guards/permissions.guard';
import { Permissions } from '../../../core/auth/decorators/permissions.decorator';

/**
 * REST API Controller governing Resident Management operations.
 * Handles resident onboarding, status modifications, and audit logs.
 */
@ApiTags('Property - Residents')
@Controller('property/residents')
@UseGuards(JwtAuthGuard, PermissionsGuard)
@ApiBearerAuth()
export class ResidentsController {
    constructor(private readonly residentService: ResidentService) {}

    @Post()
    @Permissions('residents:create')
    @ApiOperation({
        summary: 'Onboard a new Resident',
        description: 'Creates a new resident profile. Requires residents:create permission.',
    })
    @ApiResponse({ status: HttpStatus.CREATED, description: 'Resident successfully onboarded.', type: Resident })
    @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Validation failure.' })
    async createResident(
        @Body() dto: CreateResidentDto,
        @Req() req: Request,
    ): Promise<Resident> {
        const userId = (req.user as any)?.sub;
        const ipAddress = req.ip;
        const userAgent = req.headers['user-agent'];
        return this.residentService.createResident(dto, userId, ipAddress, userAgent);
    }

    @Patch(':id')
    @Permissions('residents:update')
    @ApiOperation({
        summary: 'Update Resident details',
        description: 'Modifies resident profile details. Requires residents:update permission.',
    })
    @ApiParam({ name: 'id', description: 'Resident UUID' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Resident profile updated successfully.', type: Resident })
    @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Resident not found.' })
    async updateResident(
        @Param('id') id: string,
        @Body() dto: UpdateResidentDto,
        @Req() req: Request,
    ): Promise<Resident> {
        const userId = (req.user as any)?.sub;
        const ipAddress = req.ip;
        const userAgent = req.headers['user-agent'];
        return this.residentService.updateResident(id, dto, userId, ipAddress, userAgent);
    }

    @Get()
    @Permissions('residents:read')
    @ApiOperation({
        summary: 'Query and Search Residents',
        description: 'Paginated search with extensive filters. Requires residents:read permission.',
    })
    @ApiResponse({ status: HttpStatus.OK, description: 'Residents list retrieved successfully.' })
    async getResidents(@Query() filters: ResidentSearchDto) {
        return this.residentService.paginate(filters);
    }

    @Get(':id')
    @Permissions('residents:read')
    @ApiOperation({
        summary: 'Get Resident details by ID',
        description: 'Retrieves a single resident profile. Requires residents:read permission.',
    })
    @ApiParam({ name: 'id', description: 'Resident UUID' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Resident record retrieved successfully.', type: Resident })
    @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Resident not found.' })
    async getResidentById(@Param('id') id: string): Promise<Resident> {
        return this.residentService.findResident(id);
    }

    @Delete(':id')
    @Permissions('residents:delete')
    @ApiOperation({
        summary: 'Soft Delete Resident',
        description: 'Marks a resident profile as soft-deleted. Requires residents:delete permission.',
    })
    @ApiParam({ name: 'id', description: 'Resident UUID' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Resident successfully deleted.' })
    @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Resident not found.' })
    async deleteResident(
        @Param('id') id: string,
        @Req() req: Request,
    ): Promise<void> {
        const userId = (req.user as any)?.sub;
        const ipAddress = req.ip;
        const userAgent = req.headers['user-agent'];
        return this.residentService.deleteResident(id, userId, ipAddress, userAgent);
    }
}
