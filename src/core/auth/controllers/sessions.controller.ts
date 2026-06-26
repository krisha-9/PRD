import { Controller, Get, Delete, Param, Req, UseGuards, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { Request } from 'express';
import { SessionsService } from '../services/sessions.service';
import { SessionResponseDto } from '../dto/session-response.dto';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { PermissionsGuard } from '../guards/permissions.guard';
import { Permissions } from '../decorators/permissions.decorator';

@ApiTags('Sessions')
@Controller({ path: 'sessions', version: '1' })
@UseGuards(JwtAuthGuard, PermissionsGuard)
@ApiBearerAuth()
export class SessionsController {
    constructor(private readonly sessionsService: SessionsService) {}

    @Get()
    @Permissions('sessions:read')
    @ApiOperation({
        summary: 'Get active sessions for the authenticated user',
        description: 'Requires sessions:read permission'
    })
    @ApiResponse({ status: HttpStatus.OK, type: [SessionResponseDto], description: 'Active sessions retrieved successfully.' })
    @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: 'Bearer token missing or invalid.' })
    async getActiveSessions(@Req() req: Request): Promise<SessionResponseDto[]> {
        const userId = (req.user as any).sub;
        return this.sessionsService.getActiveSessions(userId);
    }

    @Delete(':id')
    @Permissions('sessions:revoke')
    @ApiOperation({
        summary: 'Revoke a specific active session',
        description: 'Requires sessions:revoke permission'
    })
    @ApiResponse({ status: HttpStatus.OK, description: 'Session revoked successfully.' })
    @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Session not found.' })
    async revokeSession(
        @Param('id') sessionId: string,
        @Req() req: Request
    ): Promise<void> {
        const userId = (req.user as any).sub;
        await this.sessionsService.revokeSession(sessionId, userId);
    }

    @Delete()
    @Permissions('sessions:revoke')
    @ApiOperation({
        summary: 'Revoke all active sessions for the authenticated user',
        description: 'Requires sessions:revoke permission'
    })
    @ApiResponse({ status: HttpStatus.OK, description: 'All active sessions revoked successfully.' })
    async revokeAllSessions(@Req() req: Request): Promise<void> {
        const userId = (req.user as any).sub;
        await this.sessionsService.revokeAllSessions(userId, userId);
    }
}
