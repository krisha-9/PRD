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
    ApiQuery,
} from '@nestjs/swagger';
import { Request } from 'express';
import { WorkOrdersService } from '../services/work-orders.service';
import { CreateWorkOrderDto } from '../dto/create-work-order.dto';
import { UpdateWorkOrderDto } from '../dto/update-work-order.dto';
import { WorkOrderSearchDto } from '../dto/work-order-search.dto';
import { WorkOrder } from '../entities/work-order.entity';
import { JwtAuthGuard } from '../../../core/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../../core/auth/guards/permissions.guard';
import { Permissions } from '../../../core/auth/decorators/permissions.decorator';

/**
 * REST API Controller governing Contractor Work Orders.
 * 
 * ## Work Order Lifecycle
 * Tracks the scheduling, costing, milestone linkage, execution transitions,
 * start dates, cancellations, holds, and final completions of work orders.
 *
 * ## Linkages & Dependencies
 * Maps directly to:
 * - Vendors (who executes the work order)
 * - Contracts (governing values and terms)
 * - Projects and Milestones (construction timeline integrations)
 *
 * ## Concurrency & History
 * Features revision-version snapshots keeping audit histories intact across changes.
 *
 * ## Enterprise RBAC
 * Guarded by JWT authentication and permission validation hooks.
 */
@ApiTags('Contractor - Work Orders')
@Controller('contractor/work-orders')
@UseGuards(JwtAuthGuard, PermissionsGuard)
@ApiBearerAuth()
export class WorkOrdersController {
    constructor(private readonly workOrdersService: WorkOrdersService) {}

    @Post()
    @Permissions('work-orders:create')
    @ApiOperation({
        summary: 'Create Contractor Work Order',
        description: 'Creates a new work order draft. Requires work-orders:create permission.',
    })
    @ApiResponse({ status: HttpStatus.CREATED, description: 'Work Order successfully created.', type: WorkOrder })
    async createWorkOrder(
        @Body() dto: CreateWorkOrderDto,
        @Req() req: Request,
    ): Promise<WorkOrder> {
        const userId = (req.user as any)?.sub;
        const ipAddress = req.ip;
        const userAgent = req.headers['user-agent'];
        return this.workOrdersService.createWorkOrder(dto, userId, ipAddress, userAgent);
    }

    @Patch(':id')
    @Permissions('work-orders:update')
    @ApiOperation({
        summary: 'Update Work Order Profile',
        description: 'Updates details of a draft work order. Requires work-orders:update permission.',
    })
    @ApiParam({ name: 'id', description: 'Work Order UUID' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Work Order successfully updated.', type: WorkOrder })
    async updateWorkOrder(
        @Param('id') id: string,
        @Body() dto: UpdateWorkOrderDto,
        @Req() req: Request,
    ): Promise<WorkOrder> {
        const userId = (req.user as any)?.sub;
        const ipAddress = req.ip;
        const userAgent = req.headers['user-agent'];
        return this.workOrdersService.updateWorkOrder(id, dto, userId, ipAddress, userAgent);
    }

    @Get()
    @Permissions('work-orders:read')
    @ApiOperation({
        summary: 'Query and Search Work Orders',
        description: 'Paginated search with extensive query filters. Requires work-orders:read permission.',
    })
    @ApiResponse({ status: HttpStatus.OK, description: 'Paginated list of work orders retrieved.' })
    async getWorkOrders(@Query() filters: WorkOrderSearchDto) {
        return this.workOrdersService.paginate(filters);
    }

    @Get(':id')
    @Permissions('work-orders:read')
    @ApiOperation({
        summary: 'Get Work Order by ID',
        description: 'Retrieves metadata of a single work order. Requires work-orders:read permission.',
    })
    @ApiParam({ name: 'id', description: 'Work Order UUID' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Work Order detail retrieved.', type: WorkOrder })
    @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Work Order not found.' })
    async getWorkOrderById(@Param('id') id: string): Promise<WorkOrder> {
        return this.workOrdersService.findWorkOrder(id);
    }

    @Get('number/:workOrderNumber')
    @Permissions('work-orders:read')
    @ApiOperation({
        summary: 'Get Work Order by Number',
        description: 'Looks up a work order detail by reference code. Requires work-orders:read permission.',
    })
    @ApiParam({ name: 'workOrderNumber', description: 'Work Order Unique Code (e.g. WO-2026-000001)' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Work Order detail retrieved.', type: WorkOrder })
    @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Work Order not found.' })
    async getWorkOrderByNumber(@Param('workOrderNumber') workOrderNumber: string): Promise<WorkOrder> {
        return this.workOrdersService.findByWorkOrderNumber(workOrderNumber);
    }

    @Get('vendor/:vendorId')
    @Permissions('work-orders:read')
    @ApiOperation({
        summary: 'Get Work Orders by Vendor ID',
        description: 'Returns all work orders assigned to a vendor. Requires work-orders:read permission.',
    })
    @ApiParam({ name: 'vendorId', description: 'Vendor UUID' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Work orders list retrieved.', type: [WorkOrder] })
    async getWorkOrdersByVendor(@Param('vendorId') vendorId: string): Promise<WorkOrder[]> {
        return this.workOrdersService.findByVendor(vendorId);
    }

    @Get('project/:projectId')
    @Permissions('work-orders:read')
    @ApiOperation({
        summary: 'Get Work Orders by Project ID',
        description: 'Returns all work orders created under a project. Requires work-orders:read permission.',
    })
    @ApiParam({ name: 'projectId', description: 'Project UUID' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Work orders list retrieved.', type: [WorkOrder] })
    async getWorkOrdersByProject(@Param('projectId') projectId: string): Promise<WorkOrder[]> {
        return this.workOrdersService.findByProject(projectId);
    }

    @Get('contract/:contractId')
    @Permissions('work-orders:read')
    @ApiOperation({
        summary: 'Get Work Orders by Contract ID',
        description: 'Returns all work orders associated with a contract. Requires work-orders:read permission.',
    })
    @ApiParam({ name: 'contractId', description: 'Contract UUID' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Work orders list retrieved.', type: [WorkOrder] })
    async getWorkOrdersByContract(@Param('contractId') contractId: string): Promise<WorkOrder[]> {
        return this.workOrdersService.findByContract(contractId);
    }

    @Get('milestone/:milestoneId')
    @Permissions('work-orders:read')
    @ApiOperation({
        summary: 'Get Work Orders by Milestone ID',
        description: 'Returns all work orders linked to a construction milestone. Requires work-orders:read permission.',
    })
    @ApiParam({ name: 'milestoneId', description: 'Milestone UUID' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Work orders list retrieved.', type: [WorkOrder] })
    async getWorkOrdersByMilestone(@Param('milestoneId') milestoneId: string): Promise<WorkOrder[]> {
        return this.workOrdersService.findByMilestone(milestoneId);
    }

    @Patch(':id/approve')
    @Permissions('work-orders:approve')
    @ApiOperation({
        summary: 'Approve Work Order draft',
        description: 'Moves work order from DRAFT to APPROVED status. Requires work-orders:approve permission.',
    })
    @ApiParam({ name: 'id', description: 'Work Order UUID' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Work Order approved successfully.', type: WorkOrder })
    async approveWorkOrder(
        @Param('id') id: string,
        @Body() body: { remarks: string },
        @Req() req: Request,
    ): Promise<WorkOrder> {
        const userId = (req.user as any)?.sub;
        const ipAddress = req.ip;
        const userAgent = req.headers['user-agent'];
        return this.workOrdersService.approveWorkOrder(id, userId, ipAddress, userAgent);
    }

    @Patch(':id/start')
    @Permissions('work-orders:update')
    @ApiOperation({
        summary: 'Start Work Order execution',
        description: 'Transitions work order state from APPROVED to IN_PROGRESS. Requires work-orders:update permission.',
    })
    @ApiParam({ name: 'id', description: 'Work Order UUID' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Work Order execution started.', type: WorkOrder })
    async startWorkOrder(
        @Param('id') id: string,
        @Req() req: Request,
    ): Promise<WorkOrder> {
        const userId = (req.user as any)?.sub;
        const ipAddress = req.ip;
        const userAgent = req.headers['user-agent'];
        return this.workOrdersService.startWorkOrder(id, userId, ipAddress, userAgent);
    }

    @Patch(':id/complete')
    @Permissions('work-orders:update')
    @ApiOperation({
        summary: 'Complete Work Order execution',
        description: 'Transitions status from IN_PROGRESS to COMPLETED. Requires work-orders:update permission.',
    })
    @ApiParam({ name: 'id', description: 'Work Order UUID' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Work Order marked COMPLETED successfully.', type: WorkOrder })
    async completeWorkOrder(
        @Param('id') id: string,
        @Req() req: Request,
    ): Promise<WorkOrder> {
        const userId = (req.user as any)?.sub;
        const ipAddress = req.ip;
        const userAgent = req.headers['user-agent'];
        return this.workOrdersService.completeWorkOrder(id, userId, ipAddress, userAgent);
    }

    @Patch(':id/cancel')
    @Permissions('work-orders:update')
    @ApiOperation({
        summary: 'Cancel Work Order',
        description: 'Transitions work order to CANCELLED status. Requires work-orders:update permission.',
    })
    @ApiParam({ name: 'id', description: 'Work Order UUID' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Work Order cancelled.', type: WorkOrder })
    async cancelWorkOrder(
        @Param('id') id: string,
        @Req() req: Request,
    ): Promise<WorkOrder> {
        const userId = (req.user as any)?.sub;
        const ipAddress = req.ip;
        const userAgent = req.headers['user-agent'];
        return this.workOrdersService.cancelWorkOrder(id, userId, ipAddress, userAgent);
    }

    @Delete(':id')
    @Permissions('work-orders:delete')
    @ApiOperation({
        summary: 'Soft-Delete Work Order draft',
        description: 'Permits soft deleting work orders in draft. Requires work-orders:delete permission.',
    })
    @ApiParam({ name: 'id', description: 'Work Order UUID' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Work Order successfully soft-deleted.' })
    async deleteWorkOrder(
        @Param('id') id: string,
        @Req() req: Request,
    ): Promise<void> {
        const userId = (req.user as any)?.sub;
        return this.workOrdersService.deleteWorkOrder(id, userId);
    }
}
