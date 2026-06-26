import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { RefreshToken } from '../entities/refresh-token.entity';
import { BaseRepository } from './base.repository';

@Injectable()
export class RefreshTokenRepository extends BaseRepository<RefreshToken> {
    constructor(
        @InjectRepository(RefreshToken)
        private readonly refreshTokenRepo: Repository<RefreshToken>,
    ) {
        super(refreshTokenRepo);
    }

    /**
     * Revokes all refresh tokens in a family (useful for replay attack recovery).
     */
    async revokeFamily(familyId: string): Promise<void> {
        await this.repository.update(
            { familyId } as any,
            { isRevoked: true, revokedAt: new Date() }
        );
    }

    /**
     * Revokes all refresh tokens for a user.
     */
    async revokeAllForUser(userId: string): Promise<void> {
        await this.repository.update(
            { userId } as any,
            { isRevoked: true, revokedAt: new Date() }
        );
    }
}
