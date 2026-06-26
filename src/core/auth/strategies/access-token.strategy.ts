import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { JwtPayload } from '../interfaces/jwt-payload.interface';
import { UserRepository } from '../repositories/user.repository';
import { SessionRepository } from '../repositories/session.repository';
import { RedisService } from '../../database-connections/redis/redis.service';
import { SessionStatus } from '../enums/session-status.enum';

@Injectable()
export class AccessTokenStrategy extends PassportStrategy(Strategy, 'jwt') {
    constructor(
        private readonly configService: ConfigService,
        private readonly userRepo: UserRepository,
        private readonly sessionRepo: SessionRepository,
        private readonly redisService: RedisService,
    ) {
        super({
            jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
            ignoreExpiration: false,
            secretOrKey: configService.get<string>('jwt.secret'),
        });
    }

    /**
     * Validates access token payload, verifying that the user and session still exist and are active.
     * Attaches payload to request as req.user.
     */
    async validate(payload: JwtPayload): Promise<JwtPayload> {
        const cacheKey = `re_platform:session:${payload.sessionId}`;
        try {
            const cachedStatus = await this.redisService.get(cacheKey);
            if (cachedStatus === SessionStatus.ACTIVE) {
                // proceed
            } else if (cachedStatus === SessionStatus.REVOKED) {
                throw new UnauthorizedException('Session has been revoked');
            } else {
                // Not cached, query DB
                const session = await this.sessionRepo.findById(payload.sessionId);
                if (!session || session.status !== SessionStatus.ACTIVE) {
                    await this.redisService.set(cacheKey, SessionStatus.REVOKED, 604800); // cache for 7 days
                    throw new UnauthorizedException('Session has been revoked or expired');
                }
                await this.redisService.set(cacheKey, SessionStatus.ACTIVE, 900); // cache active status for 15 minutes
            }
        } catch (err) {
            if (err instanceof UnauthorizedException) {
                throw err;
            }
            // Fallback to database if Redis fails
            const session = await this.sessionRepo.findById(payload.sessionId);
            if (!session || session.status !== SessionStatus.ACTIVE) {
                throw new UnauthorizedException('Session has been revoked or expired');
            }
        }

        const user = await this.userRepo.findById(payload.sub);
        if (!user) {
            throw new UnauthorizedException('User not found or has been deactivated');
        }
        return payload;
    }
}
