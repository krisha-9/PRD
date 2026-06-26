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
import { QualityInspectionService } from '../services/quality-inspection.service';
import { CreateInspectionDto, CreateInspectionPhotoDto } from '../dto/create-inspection.dto';
import { InspectionSearchDto } from '../dto/inspection-search.dto';
import { QualityInspection } from '../entities/quality-inspection.entity';
import { QualityInspectionPhoto } from '../entities/quality-inspection-photo.entity';
import { JwtAuthGuard } from '../../../core/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../../core/auth/guards/permissions.guard';
import { Permissions } from '../../../core/auth/decorators/permissions.decorator';

/**
 * REST API Controller governing Construction Quality Inspections,
 * geo-tagged photo evidence validation gates, and rework transitions.
 * 
 * ## Inspection Lifecycle
 * Handles logging inspections, uploading evidence photos, marking rework needs,
 * and passing/failing inspections to trigger rating recalibrations.
 *
 * ## GPS & Checksum Validation
 * Ensures that all uploaded photo attachments are geo-fenced to project locations
 * and checks SHA-256 hashes for data integrity.
 *
 * ## Enterprise RBAC
 * Secures all actions using JWT authentication and permissions validation.
 */
@ApiTags('Contractor - Quality Inspections')
@Controller('contractor/quality-inspections')
@UseGuards(JwtAuthGuard, PermissionsGuard)
@ApiBearerAuth()
export class QualityInspectionController {
    constructor(private readonly qualityInspectionService: QualityInspectionService) {}

    @Post()
    @Permissions('quality-inspections:create')
    @ApiOperation({
        summary: 'Log a new Quality Inspection report',
        description: 'Creates a quality inspection for a Work Order. Requires quality-inspections:create permission.',
    })
    @ApiResponse({ status: HttpStatus.CREATED, description: 'Inspection report created successfully.', type: QualityInspection })
    async createInspection(
        @Body() dto: CreateInspectionDto,
        @Req() req: Request,
    ): Promise<QualityInspection> {
        const userId = (req.user as any)?.sub;
        const ipAddress = req.ip;
        const userAgent = req.headers['user-agent'];
        return this.qualityInspectionService.createInspection(dto, userId, ipAddress, userAgent);
    }

    @Get()
    @Permissions('quality-inspections:read')
    @ApiOperation({
        summary: 'Query and Search Quality Inspections',
        description: 'Paginated search with status, score, and date range filters. Requires quality-inspections:read permission.',
    })
    @ApiResponse({ status: HttpStatus.OK, description: 'Paginated list of quality inspections retrieved successfully.' })
    async getInspections(@Query() filters: InspectionSearchDto) {
        return this.qualityInspectionService.paginate(filters);
    }

    @Get(':id')
    @Permissions('quality-inspections:read')
    @ApiOperation({
        summary: 'Get Quality Inspection details by ID',
        description: 'Retrieves metadata of a quality inspection report. Requires quality-inspections:read permission.',
    })
    @ApiParam({ name: 'id', description: 'Inspection UUID' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Quality inspection report retrieved.', type: QualityInspection })
    @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Quality inspection not found.' })
    async getInspectionById(@Param('id') id: string): Promise<QualityInspection> {
        return this.qualityInspectionService.findById(id);
    }

    @Get('work-order/:workOrderId')
    @Permissions('quality-inspections:read')
    @ApiOperation({
        summary: 'Get all Quality Inspections for a Work Order',
        description: 'Returns all inspections recorded for a specific work order execution. Requires quality-inspections:read permission.',
    })
    @ApiParam({ name: 'workOrderId', description: 'Work Order UUID' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Inspections list retrieved successfully.', type: [QualityInspection] })
    async getInspectionsByWorkOrder(@Param('workOrderId') workOrderId: string): Promise<QualityInspection[]> {
        return this.qualityInspectionService.findByWorkOrder(workOrderId);
    }

    @Patch(':id/approve')
    @Permissions('quality-inspections:approve')
    @ApiOperation({
        summary: 'Approve Quality Inspection report',
        description: 'Transitions inspection status to PASSED and recalibrates contractor score. Requires quality-inspections:approve permission.',
    })
    @ApiParam({ name: 'id', description: 'Inspection UUID' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Inspection PASSED successfully.', type: QualityInspection })
    async approveInspection(
        @Param('id') id: string,
        @Req() req: Request,
    ): Promise<QualityInspection> {
        const userId = (req.user as any)?.sub;
        const ipAddress = req.ip;
        const userAgent = req.headers['user-agent'];
        return this.qualityInspectionService.approveInspection(id, userId, ipAddress, userAgent);
    }

    @Patch(':id/reject')
    @Permissions('quality-inspections:approve')
    @ApiOperation({
        summary: 'Reject Quality Inspection report',
        description: 'Transitions status to FAILED, blocking work order completion. Requires quality-inspections:approve permission.',
    })
    @ApiParam({ name: 'id', description: 'Inspection UUID' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Inspection FAILED successfully.', type: QualityInspection })
    async rejectInspection(
        @Param('id') id: string,
        @Body() body: { reason?: string; remarks: string },
        @Req() req: Request,
    ): Promise<QualityInspection> {
        const userId = (req.user as any)?.sub;
        const ipAddress = req.ip;
        const userAgent = req.headers['user-agent'];
        const reason = body?.reason || body?.remarks || 'Quality inspection rejection';
        const remarks = body?.remarks || 'Rejected';
        return this.qualityInspectionService.rejectInspection(id, reason, remarks, userId, ipAddress, userAgent);
    }

    @Patch(':id/rework')
    @Permissions('quality-inspections:update')
    @ApiOperation({
        summary: 'Trigger Rework on Quality Inspection',
        description: 'Transitions status to REWORK_REQUIRED. Requires quality-inspections:update permission.',
    })
    @ApiParam({ name: 'id', description: 'Inspection UUID' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Inspection status updated to REWORK_REQUIRED.', type: QualityInspection })
    async markReworkRequired(
        @Param('id') id: string,
        @Body() body: { remarks: string },
        @Req() req: Request,
    ): Promise<QualityInspection> {
        const userId = (req.user as any)?.sub;
        const ipAddress = req.ip;
        const userAgent = req.headers['user-agent'];
        const remarks = body?.remarks || 'Rework required';
        return this.qualityInspectionService.markReworkRequired(id, remarks, userId, ipAddress, userAgent);
    }

    @Post(':id/photos')
    @Permissions('quality-inspections:update')
    @ApiOperation({
        summary: 'Upload geo-tagged photo evidence for an inspection report',
        description: 'Validates and saves new inspection photo files. Requires quality-inspections:update permission.',
    })
    @ApiParam({ name: 'id', description: 'Inspection UUID' })
    @ApiResponse({ status: HttpStatus.CREATED, description: 'Photos uploaded successfully.', type: [QualityInspectionPhoto] })
    async uploadPhotos(
        @Param('id') id: string,
        @Body() photos: CreateInspectionPhotoDto[],
        @Req() req: Request,
    ): Promise<QualityInspectionPhoto[]> {
        const userId = (req.user as any)?.sub;
        const ipAddress = req.ip;
        const userAgent = req.headers['user-agent'];
        return this.qualityInspectionService.uploadInspectionPhotos(id, photos, userId, ipAddress, userAgent);
    }

    @Delete(':id')
    @Permissions('quality-inspections:delete')
    @ApiOperation({
        summary: 'Soft-Delete Quality Inspection report',
        description: 'Soft deletes inspection reports. Requires quality-inspections:delete permission.',
    })
    @ApiParam({ name: 'id', description: 'Inspection UUID' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Inspection report soft-deleted successfully.' })
    async deleteInspection(
        @Param('id') id: string,
        @Req() req: Request,
    ): Promise<void> {
        const userId = (req.user as any)?.sub;
        return this.qualityInspectionService.deleteInspection(id, userId);
    }
}
