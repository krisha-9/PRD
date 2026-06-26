import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../entities/user.entity';
import { Role } from '../entities/role.entity';
import { UserRole } from '../entities/user-role.entity';
import { BaseRepository } from './base.repository';

@Injectable()
export class UserRepository extends BaseRepository<User> {
    constructor(
        @InjectRepository(User)
        private readonly userRepo: Repository<User>,
    ) {
        super(userRepo);
    }

    /**
     * Finds a user and explicitly joins their associated roles.
     * Enforces deletedAt IS NULL check on both User and Roles.
     */
    async findUserWithRoles(userId: string): Promise<(User & { roles: Role[] }) | null> {
        return this.getQueryBuilder('user')
            .leftJoin(UserRole, 'ur', 'ur.userId = user.id')
            .leftJoinAndMapMany('user.roles', Role, 'role', 'role.id = ur.roleId AND role.deletedAt IS NULL')
            .where('user.id = :userId', { userId })
            .getOne() as Promise<(User & { roles: Role[] }) | null>;
    }
}
