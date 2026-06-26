import { Test, TestingModule } from '@nestjs/testing';
import { RolesService } from './roles.service';
import { RoleRepository } from '../repositories/role.repository';
import { UserRepository } from '../repositories/user.repository';
import { UserRoleRepository } from '../repositories/user-role.repository';
import { AuthorizationService } from './authorization.service';
import { ConflictException } from '@nestjs/common';
import { Role } from '../entities/role.entity';
import { User } from '../entities/user.entity';

describe('RolesService', () => {
    let service: RolesService;
    let mockRoleRepo: any;
    let mockUserRepo: any;
    let mockUserRoleRepo: any;
    let mockAuthService: any;

    beforeEach(async () => {
        mockRoleRepo = {
            findById: jest.fn(),
            save: jest.fn(),
            getQueryBuilder: jest.fn(),
            softDelete: jest.fn(),
        };
        mockUserRepo = {
            findById: jest.fn(),
        };
        mockUserRoleRepo = {
            exists: jest.fn(),
            save: jest.fn(),
            getQueryBuilder: jest.fn(),
            delete: jest.fn(),
        };
        mockAuthService = {
            invalidateCacheForRole: jest.fn(),
            invalidateUserPermissionsCache: jest.fn(),
        };

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                RolesService,
                { provide: RoleRepository, useValue: mockRoleRepo },
                { provide: UserRepository, useValue: mockUserRepo },
                { provide: UserRoleRepository, useValue: mockUserRoleRepo },
                { provide: AuthorizationService, useValue: mockAuthService },
            ],
        }).compile();

        service = module.get<RolesService>(RolesService);
    });

    describe('assignRoleToUser', () => {
        const userId = 'user-uuid';
        const roleId = 'role-uuid';

        it('✓ role assignment', async () => {
            mockUserRepo.findById.mockResolvedValue({ id: userId } as User);
            mockRoleRepo.findById.mockResolvedValue({ id: roleId } as Role);
            mockUserRoleRepo.exists.mockResolvedValue(false);
            mockUserRoleRepo.save.mockImplementation((ur) => Promise.resolve({ id: 'ur-id', ...ur }));

            const result = await service.assignRoleToUser(userId, roleId);

            expect(result.id).toBe('ur-id');
            expect(result.userId).toBe(userId);
            expect(result.roleId).toBe(roleId);
            expect(mockUserRoleRepo.save).toHaveBeenCalled();
            expect(mockAuthService.invalidateUserPermissionsCache).toHaveBeenCalledWith(userId);
        });

        it('✓ duplicate assignment prevention', async () => {
            mockUserRepo.findById.mockResolvedValue({ id: userId } as User);
            mockRoleRepo.findById.mockResolvedValue({ id: roleId } as Role);
            mockUserRoleRepo.exists.mockResolvedValue(true);

            await expect(service.assignRoleToUser(userId, roleId)).rejects.toThrow(ConflictException);
        });
    });

    describe('updateRole', () => {
        it('✓ should invalidate cache when role is updated', async () => {
            const role = { id: 'role-uuid', code: 'AGENT' } as Role;
            mockRoleRepo.findById.mockResolvedValue(role);
            mockRoleRepo.save.mockResolvedValue(role);

            await service.updateRole('role-uuid', { name: 'New Name' });

            expect(mockAuthService.invalidateCacheForRole).toHaveBeenCalledWith('role-uuid');
        });
    });

    describe('deleteRole', () => {
        it('✓ should invalidate cache and soft-delete role', async () => {
            const role = { id: 'role-uuid' } as Role;
            mockRoleRepo.findById.mockResolvedValue(role);

            await service.deleteRole('role-uuid');

            expect(mockRoleRepo.softDelete).toHaveBeenCalledWith('role-uuid');
            expect(mockAuthService.invalidateCacheForRole).toHaveBeenCalledWith('role-uuid');
        });
    });

    describe('removeRoleFromUser', () => {
        it('✓ should invalidate cache and remove role assignment', async () => {
            const mockQueryBuilder = {
                where: jest.fn().mockReturnThis(),
                getOne: jest.fn().mockResolvedValue({ id: 'ur-uuid', userId: 'user-uuid' }),
            };
            mockUserRoleRepo.getQueryBuilder.mockReturnValue(mockQueryBuilder);

            await service.removeRoleFromUser('user-uuid', 'role-uuid');

            expect(mockUserRoleRepo.delete).toHaveBeenCalledWith('ur-uuid');
            expect(mockAuthService.invalidateUserPermissionsCache).toHaveBeenCalledWith('user-uuid');
        });
    });
});
