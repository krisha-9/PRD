import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { RolePermission } from '../entities/role-permission.entity';
import { BaseRepository } from './base.repository';

@Injectable()
export class RolePermissionRepository extends BaseRepository<RolePermission> {
    constructor(
        @InjectRepository(RolePermission)
        private readonly rolePermissionRepo: Repository<RolePermission>,
    ) {
        super(rolePermissionRepo);
    }

    /**
     * Checks if a mapping exists for the given role ID and permission ID.
     */
    async exists(roleId: string, permissionId: string): Promise<boolean> {
        const count = await this.repository.count({
            where: { roleId, permissionId },
        });
        return count > 0;
    }
}
