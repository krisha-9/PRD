import { Controller, Get, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../../core/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../../core/auth/guards/permissions.guard';
import { Permissions } from '../../../core/auth/decorators/permissions.decorator';
import { FinanceAnalyticsService } from '../services/finance-analytics.service';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';

@ApiTags('Finance')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('finance/analytics')
export class FinanceAnalyticsController {
    constructor(private readonly analyticsService: FinanceAnalyticsService) {}

    @Get('dashboard')
    @Permissions('finance:analytics:read')
    @ApiOperation({ summary: 'Get finance KPI metrics dashboard summary' })
    async getDashboardMetrics() {
        return this.analyticsService.getDashboardMetrics();
    }
}
