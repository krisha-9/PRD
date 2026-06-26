import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { RoleRepository } from '../repositories/role.repository';
import { UserRepository } from '../repositories/user.repository';
import { UserRoleRepository } from '../repositories/user-role.repository';
import { Role } from '../entities/role.entity';
import { UserRole } from '../entities/user-role.entity';
import { CreateRoleDto } from '../dto/create-role.dto';
import { UpdateRoleDto } from '../dto/update-role.dto';
import { AuthorizationService } from './authorization.service';

@Injectable()
export class RolesService {
    constructor(
        private readonly roleRepo: RoleRepository,
        private readonly userRepo: UserRepository,
        private readonly userRoleRepo: UserRoleRepository,
        private readonly authorizationService: AuthorizationService
    ) {}

    /**
     * Creates a new role. Checks for code uniqueness.
     */
    async createRole(dto: CreateRoleDto): Promise<Role> {
        const existingRole = await this.roleRepo.getQueryBuilder('role')
            .where('role.code = :code', { code: dto.code })
            .getOne();

        if (existingRole) {
            throw new ConflictException(`Role with code ${dto.code} already exists`);
        }

        const role = new Role();
        role.name = dto.name;
        role.code = dto.code;
        role.description = dto.description;
        role.isSystem = dto.isSystem ?? false;
        role.isActive = dto.isActive ?? true;

        return this.roleRepo.save(role);
    }

    /**
     * Updates an existing role.
     */
    async updateRole(id: string, dto: UpdateRoleDto): Promise<Role> {
        const role = await this.getRole(id);

        if (dto.code && dto.code !== role.code) {
            const existingRole = await this.roleRepo.getQueryBuilder('role')
                .where('role.code = :code', { code: dto.code })
                .getOne();
            if (existingRole) {
                throw new ConflictException(`Role with code ${dto.code} already exists`);
            }
            role.code = dto.code;
        }

        if (dto.name !== undefined) role.name = dto.name;
        if (dto.description !== undefined) role.description = dto.description;
        if (dto.isSystem !== undefined) role.isSystem = dto.isSystem;
        if (dto.isActive !== undefined) role.isActive = dto.isActive;

        const updatedRole = await this.roleRepo.save(role);

        // Invalidate permissions cache for users assigned to this role
        await this.authorizationService.invalidateCacheForRole(id);

        return updatedRole;
    }

    /**
     * Soft-deletes a role.
     */
    async deleteRole(id: string): Promise<void> {
        const role = await this.getRole(id);
        await this.roleRepo.softDelete(role.id);

        // Invalidate permissions cache for users assigned to this role
        await this.authorizationService.invalidateCacheForRole(role.id);
    }

    /**
     * Gets a role by ID.
     */
    async getRole(id: string): Promise<Role> {
        const role = await this.roleRepo.findById(id);
        if (!role) {
            throw new NotFoundException(`Role with ID ${id} not found`);
        }
        return role;
    }

    /**
     * Assigns a role to a user. Prevents duplicate assignments.
     */
    async assignRoleToUser(userId: string, roleId: string): Promise<UserRole> {
        const user = await this.userRepo.findById(userId);
        if (!user) {
            throw new NotFoundException(`User with ID ${userId} not found`);
        }

        const role = await this.roleRepo.findById(roleId);
        if (!role) {
            throw new NotFoundException(`Role with ID ${roleId} not found`);
        }

        const isAssigned = await this.userRoleRepo.exists(userId, roleId);
        if (isAssigned) {
            throw new ConflictException('Role is already assigned to this user');
        }

        const userRole = new UserRole();
        userRole.userId = userId;
        userRole.roleId = roleId;

        const savedUserRole = await this.userRoleRepo.save(userRole);

        // Invalidate permissions cache for the user
        await this.authorizationService.invalidateUserPermissionsCache(userId);

        return savedUserRole;
    }

    /**
     * Removes a role assignment from a user.
     */
    async removeRoleFromUser(userId: string, roleId: string): Promise<void> {
        const userRole = await this.userRoleRepo.getQueryBuilder('ur')
            .where('ur.userId = :userId AND ur.roleId = :roleId', { userId, roleId })
            .getOne();

        if (!userRole) {
            throw new NotFoundException(`Role assignment not found for user ${userId} and role ${roleId}`);
        }

        await this.userRoleRepo.delete(userRole.id);

        // Invalidate permissions cache for the user
        await this.authorizationService.invalidateUserPermissionsCache(userId);
    }
}
