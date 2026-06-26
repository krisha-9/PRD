import { Test, TestingModule } from '@nestjs/testing';
import { AuthorizationService } from './authorization.service';
import { RedisService } from '../../database-connections/redis/redis.service';
import { PermissionRepository } from '../repositories/permission.repository';
import { UserRepository } from '../repositories/user.repository';
import { UserRoleRepository } from '../repositories/user-role.repository';
import { RolePermissionRepository } from '../repositories/role-permission.repository';
import { AuditEventRepository } from '../repositories/audit-event.repository';
import { Permission } from '../entities/permission.entity';
import { Role } from '../entities/role.entity';
import { User } from '../entities/user.entity';
import { PermissionAction } from '../enums/permission-action.enum';

describe('AuthorizationService', () => {
    let service: AuthorizationService;
    let mockRedisService: any;
    let mockPermissionRepo: any;
    let mockUserRepo: any;
    let mockUserRoleRepo: any;
    let mockRolePermissionRepo: any;
    let mockAuditEventRepo: any;

    beforeEach(async () => {
        mockRedisService = {
            get: jest.fn(),
            set: jest.fn(),
            del: jest.fn(),
        };
        mockPermissionRepo = {
            findUserPermissions: jest.fn(),
        };
        mockUserRepo = {
            findUserWithRoles: jest.fn(),
        };
        mockUserRoleRepo = {
            getQueryBuilder: jest.fn(),
        };
        mockRolePermissionRepo = {
            getQueryBuilder: jest.fn(),
        };
        mockAuditEventRepo = {
            save: jest.fn(),
        };

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                AuthorizationService,
                { provide: RedisService, useValue: mockRedisService },
                { provide: PermissionRepository, useValue: mockPermissionRepo },
                { provide: UserRepository, useValue: mockUserRepo },
                { provide: UserRoleRepository, useValue: mockUserRoleRepo },
                { provide: RolePermissionRepository, useValue: mockRolePermissionRepo },
                { provide: AuditEventRepository, useValue: mockAuditEventRepo },
            ],
        }).compile();

        service = module.get<AuthorizationService>(AuthorizationService);
    });

    describe('resolveUserPermissions', () => {
        it('✓ should resolve user permissions directly from database', async () => {
            const userId = 'user-id';
            const mockPerm1 = new Permission();
            mockPerm1.resource = 'users';
            mockPerm1.action = PermissionAction.CREATE;
            const mockPerm2 = new Permission();
            mockPerm2.resource = 'users';
            mockPerm2.action = PermissionAction.READ;

            mockPermissionRepo.findUserPermissions.mockResolvedValue([mockPerm1, mockPerm2]);

            const result = await service.resolveUserPermissions(userId);

            expect(result).toEqual([`users:${PermissionAction.CREATE}`, `users:${PermissionAction.READ}`]);
            expect(mockPermissionRepo.findUserPermissions).toHaveBeenCalledWith(userId);
        });
    });

    describe('cacheUserPermissions', () => {
        const userId = 'user-id';
        const perms = ['users:CREATE', 'users:READ'];

        it('✓ should return cached permissions if they exist (cache hit)', async () => {
            mockRedisService.get.mockResolvedValue(JSON.stringify(perms));

            const result = await service.cacheUserPermissions(userId);

            expect(result).toEqual(perms);
            expect(mockRedisService.get).toHaveBeenCalledWith(`re_platform:user_permissions:${userId}`);
            expect(mockPermissionRepo.findUserPermissions).not.toHaveBeenCalled();
        });

        it('✓ should fetch from DB and cache if not in Redis (cache miss)', async () => {
            mockRedisService.get.mockResolvedValue(null);
            const mockPerm1 = new Permission();
            mockPerm1.resource = 'users';
            mockPerm1.action = PermissionAction.CREATE;
            const mockPerm2 = new Permission();
            mockPerm2.resource = 'users';
            mockPerm2.action = PermissionAction.READ;
            mockPermissionRepo.findUserPermissions.mockResolvedValue([mockPerm1, mockPerm2]);

            const result = await service.cacheUserPermissions(userId);

            expect(result).toEqual(perms);
            expect(mockRedisService.set).toHaveBeenCalledWith(
                `re_platform:user_permissions:${userId}`,
                JSON.stringify(perms),
                3600
            );
        });

        it('✓ should fallback to DB if Redis throws an error', async () => {
            mockRedisService.get.mockRejectedValue(new Error('Redis Down'));
            const mockPerm1 = new Permission();
            mockPerm1.resource = 'users';
            mockPerm1.action = PermissionAction.CREATE;
            mockPermissionRepo.findUserPermissions.mockResolvedValue([mockPerm1]);

            const result = await service.cacheUserPermissions(userId);

            expect(result).toEqual([`users:${PermissionAction.CREATE}`]);
            expect(mockPermissionRepo.findUserPermissions).toHaveBeenCalledWith(userId);
        });
    });

    describe('checkUserPermissions', () => {
        it('✓ should return true if user has required permissions', async () => {
            mockRedisService.get.mockResolvedValue(JSON.stringify(['users:CREATE', 'users:READ']));

            const result = await service.checkUserPermissions('user-id', ['users:CREATE']);
            expect(result).toBe(true);
        });

        it('✓ should return false if user is missing permissions', async () => {
            mockRedisService.get.mockResolvedValue(JSON.stringify(['users:READ']));

            const result = await service.checkUserPermissions('user-id', ['users:CREATE']);
            expect(result).toBe(false);
        });
    });

    describe('checkUserRoles', () => {
        it('✓ should return true if user has required roles', async () => {
            const user = new User();
            user.id = 'user-id';
            const role1 = new Role();
            role1.code = 'SUPER_ADMIN';
            (user as any).roles = [role1];

            mockUserRepo.findUserWithRoles.mockResolvedValue(user);

            const result = await service.checkUserRoles('user-id', ['SUPER_ADMIN']);
            expect(result).toBe(true);
        });

        it('✓ should return false if user does not have required roles', async () => {
            const user = new User();
            user.id = 'user-id';
            const role1 = new Role();
            role1.code = 'AGENT';
            (user as any).roles = [role1];

            mockUserRepo.findUserWithRoles.mockResolvedValue(user);

            const result = await service.checkUserRoles('user-id', ['SUPER_ADMIN']);
            expect(result).toBe(false);
        });
    });

    describe('Cache Invalidation', () => {
        it('✓ invalidateUserPermissionsCache should delete the cache key', async () => {
            await service.invalidateUserPermissionsCache('user-id');
            expect(mockRedisService.del).toHaveBeenCalledWith('re_platform:user_permissions:user-id');
        });

        it('✓ invalidateCacheForRole should find all users and invalidate cache', async () => {
            const mockQueryBuilder = {
                where: jest.fn().mockReturnThis(),
                getMany: jest.fn().mockResolvedValue([{ userId: 'user-1' }, { userId: 'user-2' }]),
            };
            mockUserRoleRepo.getQueryBuilder.mockReturnValue(mockQueryBuilder);

            await service.invalidateCacheForRole('role-id');

            expect(mockRedisService.del).toHaveBeenCalledWith('re_platform:user_permissions:user-1');
            expect(mockRedisService.del).toHaveBeenCalledWith('re_platform:user_permissions:user-2');
        });

        it('✓ invalidateCacheForPermission should find affected roles and invalidate cache', async () => {
            const mockRpQueryBuilder = {
                where: jest.fn().mockReturnThis(),
                getMany: jest.fn().mockResolvedValue([{ roleId: 'role-1' }]),
            };
            mockRolePermissionRepo.getQueryBuilder.mockReturnValue(mockRpQueryBuilder);

            const mockUrQueryBuilder = {
                where: jest.fn().mockReturnThis(),
                getMany: jest.fn().mockResolvedValue([{ userId: 'user-1' }]),
            };
            mockUserRoleRepo.getQueryBuilder.mockReturnValue(mockUrQueryBuilder);

            await service.invalidateCacheForPermission('perm-id');

            expect(mockRedisService.del).toHaveBeenCalledWith('re_platform:user_permissions:user-1');
        });
    });

    describe('Audit Logging', () => {
        it('✓ should log authorization failure', async () => {
            await service.logAuthorizationFailure('user-id', 'users', 'create', '192.168.1.1', 'Mozilla');
            expect(mockAuditEventRepo.save).toHaveBeenCalledWith(
                expect.objectContaining({
                    action: 'AUTHORIZATION_FAILURE',
                    userId: 'user-id',
                    ipAddress: '192.168.1.1',
                    userAgent: 'Mozilla',
                })
            );
        });

        it('✓ should log escalation attempt', async () => {
            await service.logEscalationAttempt('user-id', 'SUPER_ADMIN', '192.168.1.1', 'Mozilla');
            expect(mockAuditEventRepo.save).toHaveBeenCalledWith(
                expect.objectContaining({
                    action: 'PERMISSION_ESCALATION_ATTEMPT',
                    userId: 'user-id',
                    ipAddress: '192.168.1.1',
                    userAgent: 'Mozilla',
                })
            );
        });
    });
});
