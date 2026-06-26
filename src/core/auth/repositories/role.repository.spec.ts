import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository, SelectQueryBuilder } from 'typeorm';
import { Role } from '../entities/role.entity';
import { RoleRepository } from './role.repository';
import { Permission } from '../entities/permission.entity';

describe('RoleRepository', () => {
    let repository: RoleRepository;
    let mockTypeormRepository: jest.Mocked<Repository<Role>>;
    let mockQueryBuilder: jest.Mocked<SelectQueryBuilder<Permission>>;

    beforeEach(async () => {
        mockQueryBuilder = {
            innerJoin: jest.fn().mockReturnThis(),
            where: jest.fn().mockReturnThis(),
            andWhere: jest.fn().mockReturnThis(),
            getMany: jest.fn(),
        } as any;

        const mockManager = {
            createQueryBuilder: jest.fn().mockReturnValue(mockQueryBuilder),
        };

        mockTypeormRepository = {
            manager: mockManager,
            metadata: {
                columns: [{ propertyName: 'deletedAt' }],
            },
        } as any;

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                RoleRepository,
                {
                    provide: getRepositoryToken(Role),
                    useValue: mockTypeormRepository,
                },
            ],
        }).compile();

        repository = module.get<RoleRepository>(RoleRepository);
    });

    it('should be defined', () => {
        expect(repository).toBeDefined();
    });

    describe('findWithPermissions', () => {
        it('should join and return permissions for role', async () => {
            const roleId = 'role-uuid';
            const mockPermissions = [{ id: 'perm-1', resource: 'bookings', action: 'APPROVE' } as unknown as Permission];
            mockQueryBuilder.getMany.mockResolvedValue(mockPermissions);

            const result = await repository.findWithPermissions(roleId);

            expect(mockTypeormRepository.manager.createQueryBuilder).toHaveBeenCalledWith(Permission, 'permission');
            expect(mockQueryBuilder.innerJoin).toHaveBeenNthCalledWith(
                1,
                expect.any(Function),
                'rp',
                'rp.permissionId = permission.id'
            );
            expect(mockQueryBuilder.innerJoin).toHaveBeenNthCalledWith(
                2,
                expect.any(Function),
                'role',
                'role.id = rp.roleId'
            );
            expect(mockQueryBuilder.where).toHaveBeenCalledWith('role.id = :roleId', { roleId });
            expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith('role.deletedAt IS NULL');
            expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith('permission.deletedAt IS NULL');
            expect(result).toEqual(mockPermissions);
        });
    });
});
