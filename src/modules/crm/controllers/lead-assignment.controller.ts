import { Controller, Post, Get, Body, Param, Req, UseGuards, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { Request } from 'express';
import { LeadAssignmentService } from '../services/lead-assignment.service';
import { LeadAssignment } from '../entities/lead-assignment.entity';
import { JwtAuthGuard } from '../../../core/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../../core/auth/guards/permissions.guard';
import { Permissions } from '../../../core/auth/decorators/permissions.decorator';

@ApiTags('Lead Assignment')
@Controller({ path: 'leads', version: '1' })
@UseGuards(JwtAuthGuard, PermissionsGuard)
@ApiBearerAuth()
export class LeadAssignmentController {
    constructor(private readonly assignmentService: LeadAssignmentService) {}

    @Post(':id/assign')
    @Permissions('leads:assign')
    @ApiOperation({
        summary: 'Assign Lead',
        description: 'Requires leads:assign permission. Manually assigns a lead to an active agent.'
    })
    @ApiResponse({ status: HttpStatus.OK, description: 'Lead assigned successfully.' })
    @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Lead or User not found.' })
    async assignLead(
        @Param('id') leadId: string,
        @Body('userId') userId: string,
        @Body('reason') reason: string,
        @Req() req: Request
    ): Promise<LeadAssignment> {
        const currentUserId = (req.user as any)?.sub;
        return this.assignmentService.assignLead(leadId, userId, currentUserId, reason);
    }

    @Post(':id/reassign')
    @Permissions('leads:reassign')
    @ApiOperation({
        summary: 'Reassign Lead',
        description: 'Requires leads:reassign permission. Transfers lead ownership to another active agent.'
    })
    @ApiResponse({ status: HttpStatus.OK, description: 'Lead reassigned successfully.' })
    @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Lead or User not found.' })
    async reassignLead(
        @Param('id') leadId: string,
        @Body('userId') userId: string,
        @Body('reason') reason: string,
        @Req() req: Request
    ): Promise<LeadAssignment> {
        const currentUserId = (req.user as any)?.sub;
        return this.assignmentService.reassignLead(leadId, userId, currentUserId, reason);
    }

    @Post(':id/round-robin')
    @Permissions('leads:assign')
    @ApiOperation({
        summary: 'Round Robin Assignment',
        description: 'Requires leads:assign permission. Allocates the lead to the next candidate in the team Round Robin.'
    })
    @ApiResponse({ status: HttpStatus.OK, description: 'Lead allocated successfully.' })
    @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Team or members not found.' })
    async assignRoundRobin(
        @Param('id') leadId: string,
        @Body('teamId') teamId: string,
        @Req() req: Request
    ): Promise<{ assignedUserId: string }> {
        const currentUserId = (req.user as any)?.sub;
        const assignedUserId = await this.assignmentService.assignRoundRobin(leadId, teamId, currentUserId);
        return { assignedUserId };
    }

    @Post(':id/team-assign')
    @Permissions('leads:team-assign')
    @ApiOperation({
        summary: 'Team Assignment',
        description: 'Requires leads:team-assign permission. Routes lead to an assignment team.'
    })
    @ApiResponse({ status: HttpStatus.OK, description: 'Lead routed to team successfully.' })
    @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Team or members not found.' })
    async assignToTeam(
        @Param('id') leadId: string,
        @Body('teamId') teamId: string,
        @Req() req: Request
    ): Promise<void> {
        const currentUserId = (req.user as any)?.sub;
        await this.assignmentService.assignToTeam(leadId, teamId, currentUserId);
    }

    @Get(':id/assignment-history')
    @Permissions('leads:assignment-history')
    @ApiOperation({
        summary: 'Get Lead Assignment History',
        description: 'Requires leads:assignment-history permission. Retrieves list of past lead assignments.'
    })
    @ApiResponse({ status: HttpStatus.OK, description: 'Assignment logs retrieved successfully.' })
    async getAssignmentHistory(@Param('id') leadId: string): Promise<LeadAssignment[]> {
        return this.assignmentService.getAssignmentHistory(leadId);
    }

    @Get('../assignment/metrics')
    @Permissions('leads:assignment-metrics')
    @ApiOperation({
        summary: 'Get Lead Assignment Metrics',
        description: 'Requires leads:assignment-metrics permission. Returns aggregated assignment load and distributions statistics.'
    })
    @ApiResponse({ status: HttpStatus.OK, description: 'Metrics data retrieved.' })
    async getAssignmentMetrics(): Promise<any> {
        return this.assignmentService.getAssignmentMetrics();
    }
}
