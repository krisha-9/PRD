import { Controller, Get, UseGuards, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { InventoryAnalyticsService } from '../services/inventory-analytics.service';
import { JwtAuthGuard } from '../../../core/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../../core/auth/guards/permissions.guard';
import { Permissions } from '../../../core/auth/decorators/permissions.decorator';

@ApiTags('Inventory Analytics')
@Controller({ path: 'inventory/analytics', version: '1' })
@UseGuards(JwtAuthGuard, PermissionsGuard)
@ApiBearerAuth()
export class InventoryAnalyticsController {
    constructor(private readonly analyticsService: InventoryAnalyticsService) {}

    @Get()
    @Permissions('analytics:read')
    @ApiOperation({
        summary: 'Get Inventory and Reservation Analytics Metrics',
        description: 'Requires analytics:read permission'
    })
    @ApiResponse({ status: HttpStatus.OK, description: 'Analytics metrics compiled.' })
    async getMetrics(): Promise<any> {
        return this.analyticsService.getMetrics();
    }
}
