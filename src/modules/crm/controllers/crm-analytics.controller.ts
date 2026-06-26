import { Controller, Get, UseGuards, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { CrmAnalyticsService } from '../services/crm-analytics.service';
import { JwtAuthGuard } from '../../../core/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../../core/auth/guards/permissions.guard';
import { Permissions } from '../../../core/auth/decorators/permissions.decorator';

@ApiTags('CRM Analytics')
@Controller({ path: 'crm/analytics', version: '1' })
@UseGuards(JwtAuthGuard, PermissionsGuard)
@ApiBearerAuth()
export class CrmAnalyticsController {
    constructor(private readonly analyticsService: CrmAnalyticsService) {}

    @Get('conversion-funnel')
    @Permissions('analytics:read')
    @ApiOperation({
        summary: 'Get CRM Conversion Funnel Metrics',
        description: 'Requires analytics:read permission'
    })
    @ApiResponse({
        status: HttpStatus.OK,
        description: 'Conversion funnel analytics retrieved successfully.',
    })
    async getConversionFunnel() {
        return this.analyticsService.getConversionFunnel();
    }
}
