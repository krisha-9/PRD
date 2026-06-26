import { Controller, Post, Get, Param, Query, UseGuards, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { ConstructionAnalyticsService } from '../services/construction-analytics.service';
import { JwtAuthGuard } from '../../../core/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../../core/auth/guards/permissions.guard';
import { Permissions } from '../../../core/auth/decorators/permissions.decorator';

@ApiTags('Construction Analytics')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('construction/projects/:projectId/kpis')
export class ConstructionAnalyticsController {
    constructor(private readonly analyticsService: ConstructionAnalyticsService) {}

    @Get('latest')
    @Permissions('construction:read')
    @ApiOperation({ summary: 'Get the latest KPI snapshot for a project' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Latest snapshot retrieved.' })
    async getLatestKPIs(@Param('projectId') projectId: string) {
        return this.analyticsService.getLatestDashboardKPIs(projectId);
    }

    @Get('history')
    @Permissions('construction:read')
    @ApiOperation({ summary: 'Get historical KPI snapshots for a project' })
    @ApiResponse({ status: HttpStatus.OK, description: 'KPI history retrieved.' })
    async getKPIHistory(
        @Param('projectId') projectId: string,
        @Query('limit') limit?: number
    ) {
        return this.analyticsService.getKPIHistory(projectId, limit);
    }

    @Post('compile')
    @Permissions('construction:create')
    @ApiOperation({ summary: 'Manually compile a new KPI snapshot' })
    @ApiResponse({ status: HttpStatus.CREATED, description: 'KPI snapshot compiled.' })
    async compileSnapshot(
        @Param('projectId') projectId: string,
        @Query('date') dateStr?: string
    ) {
        return this.analyticsService.compileKPISnapshot(projectId, dateStr);
    }
}
