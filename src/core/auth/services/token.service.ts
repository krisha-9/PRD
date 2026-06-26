import { Injectable, UnauthorizedException, Inject, forwardRef } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { RefreshTokenRepository } from '../repositories/refresh-token.repository';
import { UserRepository } from '../repositories/user.repository';
import { AuditEventRepository } from '../repositories/audit-event.repository';
import { SessionsService } from './sessions.service';
import { RefreshToken } from '../entities/refresh-token.entity';
import { User } from '../entities/user.entity';
import { JwtPayload, RefreshTokenPayload } from '../interfaces/jwt-payload.interface';
import { AuditEventType } from '../enums/audit-event-type.enum';
import * as crypto from 'crypto';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class TokenService {
    constructor(
        private readonly jwtService: JwtService,
        private readonly configService: ConfigService,
        private readonly refreshTokenRepo: RefreshTokenRepository,
        private readonly userRepo: UserRepository,
        private readonly auditEventRepo: AuditEventRepository,
        private readonly sessionsService: SessionsService
    ) {}

    /**
     * Generates a stateless Access Token (15m TTL).
     */
    async generateAccessToken(user: User, sessionId: string): Promise<string> {
        const roles = (user as any).roles ? (user as any).roles.map((r: any) => r.code) : [];
        
        const payload: JwtPayload = {
            sub: user.id,
            email: user.email,
            roles,
            sessionId,
            userType: user.userType,
        };

        return this.jwtService.signAsync(payload, {
            secret: this.configService.get<string>('jwt.secret'),
            expiresIn: '15m',
        });
    }

    /**
     * Generates a stateful Refresh Token (7d TTL) signed as a JWT.
     */
    async generateRefreshToken(userId: string, sessionId: string, jti: string): Promise<string> {
        const payload: RefreshTokenPayload = {
            sub: userId,
            sessionId,
            jti,
            type: 'refresh',
        };

        return this.jwtService.signAsync(payload, {
            secret: this.configService.get<string>('jwt.refreshSecret'),
            expiresIn: '7d',
        });
    }

    /**
     * Computes the SHA256 hash of a token signature or token.
     */
    hashToken(token: string): string {
        return crypto.createHash('sha256').update(token).digest('hex');
    }

    /**
     * Hashes and stores the refresh token metadata in the database.
     */
    async saveRefreshTokenHash(
        userId: string,
        token: string,
        familyId: string,
        expiresAt: Date,
        deviceName?: string,
        ipAddress?: string
    ): Promise<RefreshToken> {
        const refreshToken = new RefreshToken();
        refreshToken.userId = userId;
        refreshToken.familyId = familyId;
        refreshToken.tokenHash = this.hashToken(token);
        refreshToken.expiresAt = expiresAt;
        refreshToken.deviceName = deviceName;
        refreshToken.ipAddress = ipAddress;
        refreshToken.isRevoked = false;

        return this.refreshTokenRepo.save(refreshToken);
    }

    /**
     * Verifies the refresh token string, checks it against the database,
     * and performs replay attack detection.
     */
    async verifyRefreshToken(token: string): Promise<{ record: RefreshToken; payload: RefreshTokenPayload }> {
        let payload: RefreshTokenPayload;
        try {
            payload = await this.jwtService.verifyAsync<RefreshTokenPayload>(token, {
                secret: this.configService.get<string>('jwt.refreshSecret'),
            });
        } catch (err) {
            throw new UnauthorizedException('Invalid refresh token signature');
        }

        if (payload.type !== 'refresh') {
            throw new UnauthorizedException('Invalid token type');
        }

        const tokenHash = this.hashToken(token);
        const record = await this.refreshTokenRepo.getQueryBuilder('rt')
            .where('rt.tokenHash = :tokenHash', { tokenHash })
            .getOne();

        if (!record) {
            throw new UnauthorizedException('Refresh token not found');
        }

        if (record.isRevoked) {
            // REPLAY ATTACK DETECTED!
            // 1. Revoke all active sessions for the user
            await this.sessionsService.revokeAllSessions(payload.sub, 'REPLAY_ATTACK_RECOVERY');
            
            // 2. Revoke all refresh tokens in the family
            await this.refreshTokenRepo.revokeFamily(record.familyId);

            // 3. Create high-severity AuditEvent
            const auditEvent = {
                eventType: AuditEventType.SECURITY,
                module: 'AUTH',
                action: 'REFRESH_TOKEN_REPLAY',
                entityType: 'RefreshToken',
                entityId: record.id,
                metadata: {
                    userId: payload.sub,
                    familyId: record.familyId,
                    severity: 'HIGH',
                    message: 'Potential replay attack detected on revoked refresh token.',
                },
                userId: payload.sub,
            };
            await this.auditEventRepo.save(auditEvent as any);

            throw new UnauthorizedException('Refresh token has been revoked (replay attack detected)');
        }

        return { record, payload };
    }

    /**
     * Verifies the old refresh token, revokes it, and issues a new access/refresh pair (RTR).
     */
    async rotateRefreshToken(
        token: string,
        deviceName?: string,
        ipAddress?: string
    ): Promise<{ accessToken: string; refreshToken: string }> {
        const { record, payload } = await this.verifyRefreshToken(token);

        // Revoke the old token
        record.isRevoked = true;
        record.revokedAt = new Date();
        await this.refreshTokenRepo.save(record);

        // Fetch User with roles to generate access token
        const user = await this.userRepo.findUserWithRoles(payload.sub);
        if (!user) {
            throw new UnauthorizedException('User no longer exists');
        }

        // Generate new token pair
        const newJti = uuidv4();
        const accessToken = await this.generateAccessToken(user, payload.sessionId);
        const newRefreshTokenStr = await this.generateRefreshToken(payload.sub, payload.sessionId, newJti);

        // Save new refresh token using same familyId
        // Expiration is 7d from now
        const expiresAt = new Date();
        expiresAt.setDate(expiresAt.getDate() + 7);

        await this.saveRefreshTokenHash(
            payload.sub,
            newRefreshTokenStr,
            record.familyId,
            expiresAt,
            deviceName || record.deviceName,
            ipAddress || record.ipAddress
        );

        return { accessToken, refreshToken: newRefreshTokenStr };
    }
}
