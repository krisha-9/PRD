import { Injectable, Logger } from '@nestjs/common';
import { RedisService } from '../../database-connections/redis/redis.service';
import { PermissionRepository } from '../repositories/permission.repository';
import { UserRepository } from '../repositories/user.repository';
import { UserRoleRepository } from '../repositories/user-role.repository';
import { RolePermissionRepository } from '../repositories/role-permission.repository';
import { AuditEventRepository } from '../repositories/audit-event.repository';
import { AuditEventType } from '../enums/audit-event-type.enum';

@Injectable()
export class AuthorizationService {
    private readonly logger = new Logger(AuthorizationService.name);
    private readonly cachePrefix = 're_platform:user_permissions:';

    constructor(
        private readonly redisService: RedisService,
        private readonly permissionRepo: PermissionRepository,
        private readonly userRepo: UserRepository,
        private readonly userRoleRepo: UserRoleRepository,
        private readonly rolePermissionRepo: RolePermissionRepository,
        private readonly auditEventRepo: AuditEventRepository
    ) {}

    /**
     * Resolves all active permissions of a user directly from the database.
     * User -> UserRole -> Role -> RolePermission -> Permission.
     */
    async resolveUserPermissions(userId: string): Promise<string[]> {
        const permissions = await this.permissionRepo.findUserPermissions(userId);
        return permissions.map(p => `${p.resource}:${p.action}`);
    }

    /**
     * Checks if a user has all of the specified permissions.
     */
    async checkUserPermissions(userId: string, requiredPermissions: string[]): Promise<boolean> {
        const userPermissions = await this.cacheUserPermissions(userId);
        return requiredPermissions.every(perm => userPermissions.includes(perm));
    }

    /**
     * Checks if a user has all of the specified roles.
     */
    async checkUserRoles(userId: string, requiredRoles: string[]): Promise<boolean> {
        const user = await this.userRepo.findUserWithRoles(userId);
        if (!user || !user.roles) {
            return false;
        }
        const userRoleCodes = user.roles.map(r => r.code);
        return requiredRoles.every(role => userRoleCodes.includes(role));
    }

    /**
     * Resolves user permissions, checking Redis cache first.
     * Falls back to database query if Redis is unavailable.
     */
    async cacheUserPermissions(userId: string): Promise<string[]> {
        const cacheKey = `${this.cachePrefix}${userId}`;

        try {
            const cached = await this.redisService.get(cacheKey);
            if (cached) {
                return JSON.parse(cached);
            }
        } catch (err) {
            this.logger.warn(`Redis connection failure reading permissions for user ${userId}. Falling back to database.`, err);
        }

        const permissionStrings = await this.resolveUserPermissions(userId);

        try {
            // Cache permissions for 1 hour (3600 seconds)
            await this.redisService.set(cacheKey, JSON.stringify(permissionStrings), 3600);
        } catch (err) {
            this.logger.warn(`Redis connection failure writing permissions cache for user ${userId}.`, err);
        }

        return permissionStrings;
    }

    /**
     * Invalidates the permission cache for a user.
     */
    async invalidateUserPermissionsCache(userId: string): Promise<void> {
        const cacheKey = `${this.cachePrefix}${userId}`;
        try {
            await this.redisService.del(cacheKey);
        } catch (err) {
            this.logger.warn(`Redis connection failure invalidating cache for user ${userId}.`, err);
        }
    }

    /**
     * Invalidates permission cache for all users assigned to a given role.
     */
    async invalidateCacheForRole(roleId: string): Promise<void> {
        try {
            const userRoles = await this.userRoleRepo.getQueryBuilder('ur')
                .where('ur.roleId = :roleId', { roleId })
                .getMany();

            const userIds = userRoles.map(ur => ur.userId);
            if (userIds.length > 0) {
                await Promise.all(userIds.map(userId => this.invalidateUserPermissionsCache(userId)));
            }
        } catch (err) {
            this.logger.error(`Error invalidating permissions cache for role ${roleId}`, err);
        }
    }

    /**
     * Invalidates permission cache for all users affected by a permission change.
     */
    async invalidateCacheForPermission(permissionId: string): Promise<void> {
        try {
            const rolePermissions = await this.rolePermissionRepo.getQueryBuilder('rp')
                .where('rp.permissionId = :permissionId', { permissionId })
                .getMany();

            const roleIds = rolePermissions.map(rp => rp.roleId);
            if (roleIds.length > 0) {
                await Promise.all(roleIds.map(roleId => this.invalidateCacheForRole(roleId)));
            }
        } catch (err) {
            this.logger.error(`Error invalidating permissions cache for permission ${permissionId}`, err);
        }
    }

    /**
     * Logs authorization failure.
     */
    async logAuthorizationFailure(
        userId: string,
        resource: string,
        action: string,
        ipAddress?: string,
        userAgent?: string
    ): Promise<void> {
        const auditEvent = {
            eventType: AuditEventType.SECURITY,
            module: 'AUTH',
            action: 'AUTHORIZATION_FAILURE',
            entityType: 'User',
            entityId: userId,
            metadata: {
                userId,
                resource,
                action,
                timestamp: new Date().toISOString(),
                message: `User ${userId} was denied authorization to ${resource}:${action}.`,
            },
            userId,
            ipAddress,
            userAgent,
        };
        await this.auditEventRepo.save(auditEvent as any);
    }

    /**
     * Logs permission escalation attempt.
     */
    async logEscalationAttempt(
        userId: string,
        targetRoleOrPerm: string,
        ipAddress?: string,
        userAgent?: string
    ): Promise<void> {
        const auditEvent = {
            eventType: AuditEventType.SECURITY,
            module: 'AUTH',
            action: 'PERMISSION_ESCALATION_ATTEMPT',
            entityType: 'User',
            entityId: userId,
            metadata: {
                userId,
                targetRoleOrPerm,
                timestamp: new Date().toISOString(),
                message: `User ${userId} attempted to escalate privileges to include ${targetRoleOrPerm}.`,
            },
            userId,
            ipAddress,
            userAgent,
        };
        await this.auditEventRepo.save(auditEvent as any);
    }
}
