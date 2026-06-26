import { Test, TestingModule } from '@nestjs/testing';
import { PermissionsService } from './permissions.service';
import { PermissionRepository } from '../repositories/permission.repository';
import { RoleRepository } from '../repositories/role.repository';
import { RolePermissionRepository } from '../repositories/role-permission.repository';
import { AuthorizationService } from './authorization.service';
import { ConflictException } from '@nestjs/common';
import { Role } from '../entities/role.entity';
import { Permission } from '../entities/permission.entity';
import { PermissionAction } from '../enums/permission-action.enum';

describe('PermissionsService', () => {
    let service: PermissionsService;
    let mockPermissionRepo: any;
    let mockRoleRepo: any;
    let mockRolePermissionRepo: any;
    let mockAuthService: any;

    beforeEach(async () => {
        mockPermissionRepo = {
            findById: jest.fn(),
            save: jest.fn(),
            getQueryBuilder: jest.fn(),
        };
        mockRoleRepo = {
            findById: jest.fn(),
        };
        mockRolePermissionRepo = {
            exists: jest.fn(),
            save: jest.fn(),
            getQueryBuilder: jest.fn(),
            delete: jest.fn(),
        };
        mockAuthService = {
            invalidateCacheForPermission: jest.fn(),
            invalidateCacheForRole: jest.fn(),
        };

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                PermissionsService,
                { provide: PermissionRepository, useValue: mockPermissionRepo },
                { provide: RoleRepository, useValue: mockRoleRepo },
                { provide: RolePermissionRepository, useValue: mockRolePermissionRepo },
                { provide: AuthorizationService, useValue: mockAuthService },
            ],
        }).compile();

        service = module.get<PermissionsService>(PermissionsService);
    });

    describe('assignPermissionToRole', () => {
        const roleId = 'role-uuid';
        const permissionId = 'permission-uuid';

        it('✓ permission assignment', async () => {
            mockRoleRepo.findById.mockResolvedValue({ id: roleId } as Role);
            mockPermissionRepo.findById.mockResolvedValue({ id: permissionId } as Permission);
            mockRolePermissionRepo.exists.mockResolvedValue(false);
            mockRolePermissionRepo.save.mockImplementation((rp) => Promise.resolve({ id: 'rp-id', ...rp }));

            const result = await service.assignPermissionToRole(roleId, permissionId);

            expect(result.id).toBe('rp-id');
            expect(result.roleId).toBe(roleId);
            expect(result.permissionId).toBe(permissionId);
            expect(mockRolePermissionRepo.save).toHaveBeenCalled();
            expect(mockAuthService.invalidateCacheForRole).toHaveBeenCalledWith(roleId);
        });

        it('✓ duplicate prevention', async () => {
            mockRoleRepo.findById.mockResolvedValue({ id: roleId } as Role);
            mockPermissionRepo.findById.mockResolvedValue({ id: permissionId } as Permission);
            mockRolePermissionRepo.exists.mockResolvedValue(true);

            await expect(service.assignPermissionToRole(roleId, permissionId)).rejects.toThrow(ConflictException);
        });
    });

    describe('updatePermission', () => {
        it('✓ should invalidate cache when permission is updated', async () => {
            const permission = { id: 'perm-uuid', resource: 'users', action: PermissionAction.CREATE } as unknown as Permission;
            mockPermissionRepo.findById.mockResolvedValue(permission);
            mockPermissionRepo.save.mockResolvedValue(permission);

            await service.updatePermission('perm-uuid', { description: 'Updated desc' });

            expect(mockAuthService.invalidateCacheForPermission).toHaveBeenCalledWith('perm-uuid');
        });
    });

    describe('removePermissionFromRole', () => {
        it('✓ should invalidate cache and remove permission from role', async () => {
            const mockQueryBuilder = {
                where: jest.fn().mockReturnThis(),
                getOne: jest.fn().mockResolvedValue({ id: 'rp-uuid', roleId: 'role-uuid' }),
            };
            mockRolePermissionRepo.getQueryBuilder.mockReturnValue(mockQueryBuilder);

            await service.removePermissionFromRole('role-uuid', 'perm-uuid');

            expect(mockRolePermissionRepo.delete).toHaveBeenCalledWith('rp-uuid');
            expect(mockAuthService.invalidateCacheForRole).toHaveBeenCalledWith('role-uuid');
        });
    });
});
