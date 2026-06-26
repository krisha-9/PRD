import { Controller, Get, UseGuards, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { LegalAnalyticsService } from '../services/legal-analytics.service';
import { JwtAuthGuard } from '../../../core/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../../core/auth/guards/permissions.guard';
import { Permissions } from '../../../core/auth/decorators/permissions.decorator';

@ApiTags('Legal Analytics')
@Controller({ path: 'legal-analytics', version: '1' })
@UseGuards(JwtAuthGuard, PermissionsGuard)
@ApiBearerAuth()
export class LegalAnalyticsController {
    constructor(private readonly analyticsService: LegalAnalyticsService) {}

    @Get('agreements')
    @Permissions('legal:analytics')
    @ApiOperation({ summary: 'Get Agreement Status Stats', description: 'Requires legal:analytics permission' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Agreement stats retrieved.' })
    async getAgreementStats() {
        return this.analyticsService.getAgreementStats();
    }

    @Get('registrations')
    @Permissions('legal:analytics')
    @ApiOperation({ summary: 'Get Registration Status and Stamp Duty Stats', description: 'Requires legal:analytics permission' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Registration stats retrieved.' })
    async getRegistrationStats() {
        return this.analyticsService.getRegistrationStats();
    }

    @Get('possessions')
    @Permissions('legal:analytics')
    @ApiOperation({ summary: 'Get Possession Lifecycle Stats', description: 'Requires legal:analytics permission' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Possession stats retrieved.' })
    async getPossessionStats() {
        return this.analyticsService.getPossessionStats();
    }

    @Get('checklists')
    @Permissions('legal:analytics')
    @ApiOperation({ summary: 'Get Handover Checklist Completion Summary', description: 'Requires legal:analytics permission' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Checklist summary retrieved.' })
    async getChecklistSummary() {
        return this.analyticsService.getChecklistSummary();
    }

    @Get('owners')
    @Permissions('legal:analytics')
    @ApiOperation({ summary: 'Get Property Owners Summary', description: 'Requires legal:analytics permission' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Property owners summary retrieved.' })
    async getPropertyOwnerSummary() {
        return this.analyticsService.getPropertyOwnerSummary();
    }
}
