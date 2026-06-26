import { Injectable, NotFoundException } from '@nestjs/common';
import { SessionRepository } from '../repositories/session.repository';
import { UserSession } from '../entities/user-session.entity';
import { SessionStatus } from '../enums/session-status.enum';
import { RedisService } from '../../database-connections/redis/redis.service';

@Injectable()
export class SessionsService {
    constructor(
        private readonly sessionRepo: SessionRepository,
        private readonly redisService: RedisService,
    ) {}

    /**
     * Gets all currently active sessions for a specific user.
     */
    async getActiveSessions(userId: string): Promise<UserSession[]> {
        return this.sessionRepo.getQueryBuilder('session')
            .where('session.userId = :userId', { userId })
            .andWhere('session.status = :status', { status: SessionStatus.ACTIVE })
            .andWhere('(session.expiresAt IS NULL OR session.expiresAt > :now)', { now: new Date() })
            .getMany();
    }

    /**
     * Revokes a specific session by updating its status and setting audit properties.
     */
    async revokeSession(sessionId: string, revokedBy?: string): Promise<void> {
        const session = await this.sessionRepo.findById(sessionId);
        if (!session) {
            throw new NotFoundException(`Session with ID ${sessionId} not found`);
        }

        session.status = SessionStatus.REVOKED;
        session.revokedAt = new Date();
        session.revokedBy = revokedBy || 'SYSTEM';

        await this.sessionRepo.save(session);
        await this.redisService.set(`re_platform:session:${sessionId}`, SessionStatus.REVOKED, 604800); // 7 days TTL
    }

    /**
     * Revokes all active sessions for a specific user.
     */
    async revokeAllSessions(userId: string, revokedBy?: string): Promise<void> {
        const activeSessions = await this.getActiveSessions(userId);

        for (const session of activeSessions) {
            session.status = SessionStatus.REVOKED;
            session.revokedAt = new Date();
            session.revokedBy = revokedBy || 'SYSTEM';
            await this.sessionRepo.save(session);
            await this.redisService.set(`re_platform:session:${session.id}`, SessionStatus.REVOKED, 604800); // 7 days TTL
        }
    }
}
