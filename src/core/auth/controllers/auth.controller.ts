import { Controller, Post, Body, Req, Ip, UseGuards, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { Request } from 'express';
import { AuthService } from '../services/auth.service';
import { LoginDto } from '../dto/login.dto';
import { RefreshTokenDto } from '../dto/refresh-token.dto';
import { LogoutDto } from '../dto/logout.dto';
import { AuthResponseDto } from '../dto/auth-response.dto';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';

@ApiTags('Authentication')
@Controller({ path: 'auth', version: '1' })
export class AuthController {
    constructor(private readonly authService: AuthService) {}

    @Post('login')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Authenticate user credentials' })
    @ApiResponse({ status: HttpStatus.OK, type: AuthResponseDto, description: 'Authentication successful.' })
    @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: 'Invalid email or password.' })
    async login(
        @Body() dto: LoginDto,
        @Ip() ip: string,
        @Req() req: Request
    ): Promise<AuthResponseDto> {
        const userAgent = req.headers['user-agent'] || '';
        return this.authService.login(dto.email, dto.password, ip, userAgent);
    }

    @Post('refresh')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Refresh access token using rotation' })
    @ApiResponse({ status: HttpStatus.OK, type: AuthResponseDto, description: 'Token refreshed successfully.' })
    @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: 'Invalid or revoked refresh token.' })
    async refresh(
        @Body() dto: RefreshTokenDto,
        @Ip() ip: string,
        @Req() req: Request
    ): Promise<AuthResponseDto> {
        const userAgent = req.headers['user-agent'] || '';
        return this.authService.refresh(dto.refreshToken, ip, userAgent);
    }

    @Post('logout')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Log out of current session' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Logged out successfully.' })
    @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: 'Invalid refresh token.' })
    async logout(@Body() dto: LogoutDto): Promise<void> {
        await this.authService.logout(dto.refreshToken);
    }

    @Post('logout-all')
    @UseGuards(JwtAuthGuard)
    @ApiBearerAuth()
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Log out of all active sessions across devices' })
    @ApiResponse({ status: HttpStatus.OK, description: 'All sessions successfully revoked.' })
    @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: 'Bearer token missing or invalid.' })
    async logoutAll(@Req() req: Request): Promise<void> {
        const userId = (req.user as any).sub;
        await this.authService.logoutAll(userId);
    }
}
