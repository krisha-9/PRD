import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Role } from '../entities/role.entity';
import { Permission } from '../entities/permission.entity';
import { RolePermission } from '../entities/role-permission.entity';
import { BaseRepository } from './base.repository';

@Injectable()
export class RoleRepository extends BaseRepository<Role> {
    constructor(
        @InjectRepository(Role)
        private readonly roleRepo: Repository<Role>,
    ) {
        super(roleRepo);
    }

    /**
     * Finds permissions associated with a role.
     * Returns Permission entities directly, filtering out soft-deleted roles and permissions.
     */
    async findWithPermissions(roleId: string): Promise<Permission[]> {
        return this.repository.manager
            .createQueryBuilder(Permission, 'permission')
            .innerJoin(RolePermission, 'rp', 'rp.permissionId = permission.id')
            .innerJoin(Role, 'role', 'role.id = rp.roleId')
            .where('role.id = :roleId', { roleId })
            .andWhere('role.deletedAt IS NULL')
            .andWhere('permission.deletedAt IS NULL')
            .getMany();
    }
}
