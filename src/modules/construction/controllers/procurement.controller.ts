import { Controller, Post, Put, Body, Param, UseGuards, Req, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { ProcurementService } from '../services/procurement.service';
import { CreateProcurementOrderDto } from '../dto/create-procurement-order.dto';
import { RecordReceiptDto } from '../dto/record-receipt.dto';
import { ApproveProgressLogDto } from '../dto/approve-progress-log.dto'; // Reuse for remarks
import { JwtAuthGuard } from '../../../core/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../../core/auth/guards/permissions.guard';
import { Permissions } from '../../../core/auth/decorators/permissions.decorator';
import { CurrentUser } from '../../../core/auth/decorators/current-user.decorator';

@ApiTags('Procurement')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('procurement')
export class ProcurementController {
    constructor(private readonly procurementService: ProcurementService) {}

    @Post('orders')
    @Permissions('procurement:create')
    @ApiOperation({ summary: 'Create a new procurement purchase order (DRAFT)' })
    @ApiResponse({ status: HttpStatus.CREATED, description: 'PO created successfully.' })
    async createPO(
        @Body() dto: CreateProcurementOrderDto,
        @CurrentUser() user: any,
        @Req() req: any
    ) {
        return this.procurementService.createProcurementOrder(dto, user?.sub, req?.headers?.['x-correlation-id']);
    }

    @Put('orders/:id')
    @Permissions('procurement:update')
    @ApiOperation({ summary: 'Update/version an existing procurement order' })
    @ApiResponse({ status: HttpStatus.OK, description: 'PO updated/versioned successfully.' })
    async updatePO(
        @Param('id') id: string,
        @Body() dto: Partial<CreateProcurementOrderDto>,
        @CurrentUser() user: any,
        @Req() req: any
    ) {
        return this.procurementService.updateProcurementOrder(id, dto, user?.sub, req?.headers?.['x-correlation-id']);
    }

    @Post('orders/:id/submit')
    @Permissions('procurement:update')
    @ApiOperation({ summary: 'Submit procurement order for approval' })
    @ApiResponse({ status: HttpStatus.OK, description: 'PO status changed to PENDING_APPROVAL.' })
    async submitForApproval(
        @Param('id') id: string,
        @CurrentUser() user: any,
        @Req() req: any
    ) {
        return this.procurementService.submitForApproval(id, user?.sub, req?.headers?.['x-correlation-id']);
    }

    @Post('orders/:id/approve')
    @Permissions('procurement:approve')
    @ApiOperation({ summary: 'Approve a procurement order (Routes via Approval Matrix)' })
    @ApiResponse({ status: HttpStatus.OK, description: 'PO approved successfully.' })
    async approvePO(
        @Param('id') id: string,
        @CurrentUser() user: any,
        @Req() req: any
    ) {
        const roleCodes = Array.isArray(user?.roles)
            ? user.roles.map((r: any) => typeof r === 'string' ? r : r.code)
            : [];
        return this.procurementService.approveProcurementOrder(id, roleCodes, user?.sub, req?.headers?.['x-correlation-id']);
    }

    @Post('orders/:id/reject')
    @Permissions('procurement:approve')
    @ApiOperation({ summary: 'Reject a procurement order' })
    @ApiResponse({ status: HttpStatus.OK, description: 'PO rejected.' })
    async rejectPO(
        @Param('id') id: string,
        @Body() dto: ApproveProgressLogDto,
        @CurrentUser() user: any,
        @Req() req: any
    ) {
        return this.procurementService.rejectProcurementOrder(id, dto.approvalRemarks || 'Rejected', user?.sub, req?.headers?.['x-correlation-id']);
    }

    @Post('orders/:id/place')
    @Permissions('procurement:update')
    @ApiOperation({ summary: 'Transition approved PO to ORDERED' })
    @ApiResponse({ status: HttpStatus.OK, description: 'PO ordered.' })
    async placeOrder(
        @Param('id') id: string,
        @CurrentUser() user: any,
        @Req() req: any
    ) {
        return this.procurementService.placeOrder(id, user?.sub, req?.headers?.['x-correlation-id']);
    }

    @Post('orders/:id/receipt')
    @Permissions('procurement:create')
    @ApiOperation({ summary: 'Record receipt of materials and validate over-delivery' })
    @ApiResponse({ status: HttpStatus.CREATED, description: 'Receipt recorded successfully.' })
    async recordReceipt(
        @Param('id') id: string,
        @Body() dto: RecordReceiptDto,
        @CurrentUser() user: any,
        @Req() req: any
    ) {
        return this.procurementService.recordReceipt(id, dto, user?.sub, req?.headers?.['x-correlation-id']);
    }
}
