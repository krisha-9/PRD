import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository, SelectQueryBuilder } from 'typeorm';
import { User } from '../entities/user.entity';
import { UserRepository } from './user.repository';

describe('UserRepository', () => {
    let repository: UserRepository;
    let mockTypeormRepository: jest.Mocked<Repository<User>>;
    let mockQueryBuilder: jest.Mocked<SelectQueryBuilder<User>>;

    beforeEach(async () => {
        mockQueryBuilder = {
            leftJoin: jest.fn().mockReturnThis(),
            leftJoinAndMapMany: jest.fn().mockReturnThis(),
            where: jest.fn().mockReturnThis(),
            andWhere: jest.fn().mockReturnThis(),
            getOne: jest.fn(),
        } as any;

        mockTypeormRepository = {
            createQueryBuilder: jest.fn().mockReturnValue(mockQueryBuilder),
            metadata: {
                columns: [{ propertyName: 'deletedAt' }],
            },
            findOne: jest.fn(),
            find: jest.fn(),
        } as any;

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                UserRepository,
                {
                    provide: getRepositoryToken(User),
                    useValue: mockTypeormRepository,
                },
            ],
        }).compile();

        repository = module.get<UserRepository>(UserRepository);
    });

    it('should be defined', () => {
        expect(repository).toBeDefined();
    });

    describe('findUserWithRoles', () => {
        it('should call query builder with correct joins and filters', async () => {
            const userId = 'user-uuid';
            const mockUser = { id: userId, email: 'test@example.com' } as User;
            mockQueryBuilder.getOne.mockResolvedValue(mockUser);

            const result = await repository.findUserWithRoles(userId);

            expect(mockTypeormRepository.createQueryBuilder).toHaveBeenCalledWith('user');
            expect(mockQueryBuilder.leftJoin).toHaveBeenCalledWith(expect.any(Function), 'ur', 'ur.userId = user.id');
            expect(mockQueryBuilder.leftJoinAndMapMany).toHaveBeenCalledWith(
                'user.roles',
                expect.any(Function),
                'role',
                'role.id = ur.roleId AND role.deletedAt IS NULL'
            );
            expect(mockQueryBuilder.where).toHaveBeenCalledWith('user.id = :userId', { userId });
            expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith('user.deletedAt IS NULL');
            expect(result).toEqual(mockUser);
        });
    });

    describe('BaseRepository functionality', () => {
        it('should find by id', async () => {
            const mockUser = { id: 'uuid' } as User;
            mockTypeormRepository.findOne.mockResolvedValue(mockUser);

            const result = await repository.findById('uuid');

            expect(mockTypeormRepository.findOne).toHaveBeenCalledWith({
                where: { id: 'uuid' },
            });
            expect(result).toEqual(mockUser);
        });

        it('should find all', async () => {
            const mockUsers = [{ id: 'uuid' }] as User[];
            mockTypeormRepository.find.mockResolvedValue(mockUsers);

            const result = await repository.findAll();

            expect(mockTypeormRepository.find).toHaveBeenCalled();
            expect(result).toEqual(mockUsers);
        });
    });
});
