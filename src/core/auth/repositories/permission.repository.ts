import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Permission } from '../entities/permission.entity';
import { BaseRepository } from './base.repository';

import { RolePermission } from '../entities/role-permission.entity';
import { Role } from '../entities/role.entity';
import { UserRole } from '../entities/user-role.entity';

@Injectable()
export class PermissionRepository extends BaseRepository<Permission> {
    constructor(
        @InjectRepository(Permission)
        private readonly permissionRepo: Repository<Permission>,
    ) {
        super(permissionRepo);
    }

    /**
     * Resolves and retrieves active permissions for a user via their assigned active roles.
     */
    async findUserPermissions(userId: string): Promise<Permission[]> {
        return this.repository.manager
            .createQueryBuilder(Permission, 'permission')
            .innerJoin(RolePermission, 'rp', 'rp.permissionId = permission.id')
            .innerJoin(Role, 'role', 'role.id = rp.roleId')
            .innerJoin(UserRole, 'ur', 'ur.roleId = role.id')
            .where('ur.userId = :userId', { userId })
            .andWhere('role.deletedAt IS NULL')
            .andWhere('role.isActive = true')
            .andWhere('permission.deletedAt IS NULL')
            .andWhere('permission.isActive = true')
            .getMany();
    }
}
