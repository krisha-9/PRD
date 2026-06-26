import { Injectable, UnauthorizedException } from '@nestjs/common';
import { UserRepository } from '../repositories/user.repository';
import { SessionRepository } from '../repositories/session.repository';
import { RefreshTokenRepository } from '../repositories/refresh-token.repository';
import { TokenService } from './token.service';
import { SessionsService } from './sessions.service';
import { UserSession } from '../entities/user-session.entity';
import { SessionStatus } from '../enums/session-status.enum';
import * as bcrypt from 'bcrypt';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class AuthService {
    constructor(
        private readonly userRepo: UserRepository,
        private readonly sessionRepo: SessionRepository,
        private readonly refreshTokenRepo: RefreshTokenRepository,
        private readonly tokenService: TokenService,
        private readonly sessionsService: SessionsService
    ) {}

    /**
     * Authenticates user via email/password, initializes session,
     * registers and returns Access + Refresh token pair.
     */
    async login(
        email: string,
        password: string,
        clientIp?: string,
        userAgent?: string
    ): Promise<{ accessToken: string; refreshToken: string }> {
        const user = await this.userRepo.getQueryBuilder('user')
            .where('user.email = :email', { email })
            .getOne();

        if (!user) {
            throw new UnauthorizedException('Invalid credentials');
        }

        const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
        if (!isPasswordValid) {
            throw new UnauthorizedException('Invalid credentials');
        }

        const userWithRoles = await this.userRepo.findUserWithRoles(user.id);
        if (!userWithRoles) {
            throw new UnauthorizedException('User roles could not be resolved');
        }

        // Initialize UserSession
        const session = new UserSession();
        session.userId = user.id;
        session.ipAddress = clientIp;
        session.browser = userAgent;
        session.status = SessionStatus.ACTIVE;
        
        // Expiration is 7d matching refresh token
        const expiresAt = new Date();
        expiresAt.setDate(expiresAt.getDate() + 7);
        session.expiresAt = expiresAt;
        session.lastActivityAt = new Date();

        const savedSession = await this.sessionRepo.save(session);

        const familyId = uuidv4();
        const jti = uuidv4();

        const accessToken = await this.tokenService.generateAccessToken(userWithRoles, savedSession.id);
        const refreshToken = await this.tokenService.generateRefreshToken(user.id, savedSession.id, jti);

        // Save refresh token hash
        await this.tokenService.saveRefreshTokenHash(
            user.id,
            refreshToken,
            familyId,
            expiresAt,
            userAgent,
            clientIp
        );

        return { accessToken, refreshToken };
    }

    /**
     * Refreshes access and refresh tokens using RTR.
     */
    async refresh(
        refreshToken: string,
        clientIp?: string,
        userAgent?: string
    ): Promise<{ accessToken: string; refreshToken: string }> {
        return this.tokenService.rotateRefreshToken(refreshToken, userAgent, clientIp);
    }

    /**
     * Logs out the user from the current session.
     */
    async logout(refreshToken: string): Promise<void> {
        const { record, payload } = await this.tokenService.verifyRefreshToken(refreshToken);

        // Revoke refresh token
        record.isRevoked = true;
        record.revokedAt = new Date();
        await this.refreshTokenRepo.save(record);

        // Revoke associated session
        await this.sessionsService.revokeSession(payload.sessionId, 'LOGOUT');
    }

    /**
     * Logs out user from all devices.
     */
    async logoutAll(userId: string): Promise<void> {
        // Revoke all sessions
        await this.sessionsService.revokeAllSessions(userId, 'GLOBAL_LOGOUT');

        // Revoke all refresh tokens
        await this.refreshTokenRepo.revokeAllForUser(userId);
    }
}
