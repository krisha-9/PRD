import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PermissionRepository } from '../repositories/permission.repository';
import { RoleRepository } from '../repositories/role.repository';
import { RolePermissionRepository } from '../repositories/role-permission.repository';
import { Permission } from '../entities/permission.entity';
import { RolePermission } from '../entities/role-permission.entity';
import { CreatePermissionDto } from '../dto/create-permission.dto';
import { UpdatePermissionDto } from '../dto/update-permission.dto';
import { AuthorizationService } from './authorization.service';

@Injectable()
export class PermissionsService {
    constructor(
        private readonly permissionRepo: PermissionRepository,
        private readonly roleRepo: RoleRepository,
        private readonly rolePermissionRepo: RolePermissionRepository,
        private readonly authorizationService: AuthorizationService
    ) {}

    /**
     * Creates a new permission. Checks for resource-action uniqueness.
     */
    async createPermission(dto: CreatePermissionDto): Promise<Permission> {
        const existingPermission = await this.permissionRepo.getQueryBuilder('perm')
            .where('perm.resource = :resource AND perm.action = :action', {
                resource: dto.resource,
                action: dto.action,
            })
            .getOne();

        if (existingPermission) {
            throw new ConflictException(
                `Permission already exists for resource '${dto.resource}' and action '${dto.action}'`
            );
        }

        const permission = new Permission();
        permission.resource = dto.resource;
        permission.action = dto.action;
        permission.description = dto.description;
        permission.isActive = dto.isActive ?? true;

        return this.permissionRepo.save(permission);
    }

    /**
     * Updates an existing permission.
     */
    async updatePermission(id: string, dto: UpdatePermissionDto): Promise<Permission> {
        const permission = await this.getPermission(id);

        const resource = dto.resource ?? permission.resource;
        const action = dto.action ?? permission.action;

        if (dto.resource !== undefined || dto.action !== undefined) {
            const existingPermission = await this.permissionRepo.getQueryBuilder('perm')
                .where('perm.resource = :resource AND perm.action = :action AND perm.id != :id', {
                    resource,
                    action,
                    id,
                })
                .getOne();
            if (existingPermission) {
                throw new ConflictException(
                    `Permission already exists for resource '${resource}' and action '${action}'`
                );
            }
            permission.resource = resource;
            permission.action = action;
        }

        if (dto.description !== undefined) permission.description = dto.description;
        if (dto.isActive !== undefined) permission.isActive = dto.isActive;

        const updatedPermission = await this.permissionRepo.save(permission);

        // Invalidate permissions cache for affected users
        await this.authorizationService.invalidateCacheForPermission(id);

        return updatedPermission;
    }

    /**
     * Gets a permission by ID.
     */
    async getPermission(id: string): Promise<Permission> {
        const permission = await this.permissionRepo.findById(id);
        if (!permission) {
            throw new NotFoundException(`Permission with ID ${id} not found`);
        }
        return permission;
    }

    /**
     * Assigns a permission to a role. Prevents duplicate assignments.
     */
    async assignPermissionToRole(roleId: string, permissionId: string): Promise<RolePermission> {
        const role = await this.roleRepo.findById(roleId);
        if (!role) {
            throw new NotFoundException(`Role with ID ${roleId} not found`);
        }

        const permission = await this.permissionRepo.findById(permissionId);
        if (!permission) {
            throw new NotFoundException(`Permission with ID ${permissionId} not found`);
        }

        const isMapped = await this.rolePermissionRepo.exists(roleId, permissionId);
        if (isMapped) {
            throw new ConflictException('Permission is already assigned to this role');
        }

        const rolePermission = new RolePermission();
        rolePermission.roleId = roleId;
        rolePermission.permissionId = permissionId;

        const savedRolePerm = await this.rolePermissionRepo.save(rolePermission);

        // Invalidate cache for all users assigned to this role
        await this.authorizationService.invalidateCacheForRole(roleId);

        return savedRolePerm;
    }

    /**
     * Removes a permission assignment from a role.
     */
    async removePermissionFromRole(roleId: string, permissionId: string): Promise<void> {
        const rolePermission = await this.rolePermissionRepo.getQueryBuilder('rp')
            .where('rp.roleId = :roleId AND rp.permissionId = :permissionId', { roleId, permissionId })
            .getOne();

        if (!rolePermission) {
            throw new NotFoundException(
                `Permission assignment not found for role ${roleId} and permission ${permissionId}`
            );
        }

        await this.rolePermissionRepo.delete(rolePermission.id);

        // Invalidate cache for all users assigned to this role
        await this.authorizationService.invalidateCacheForRole(roleId);
    }
}
