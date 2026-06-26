import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserRole } from '../entities/user-role.entity';
import { BaseRepository } from './base.repository';

@Injectable()
export class UserRoleRepository extends BaseRepository<UserRole> {
    constructor(
        @InjectRepository(UserRole)
        private readonly userRoleRepo: Repository<UserRole>,
    ) {
        super(userRoleRepo);
    }

    /**
     * Checks if a mapping exists for the given user ID and role ID.
     */
    async exists(userId: string, roleId: string): Promise<boolean> {
        const count = await this.repository.count({
            where: { userId, roleId },
        });
        return count > 0;
    }
}
