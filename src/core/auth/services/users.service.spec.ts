import { Test, TestingModule } from '@nestjs/testing';
import { UsersService } from './users.service';
import { UserRepository } from '../repositories/user.repository';
import { CreateUserDto } from '../dto/create-user.dto';
import { UserType } from '../enums/user-type.enum';
import { BadRequestException, ConflictException } from '@nestjs/common';

describe('UsersService', () => {
    let service: UsersService;
    let mockUserRepo: any;

    beforeEach(async () => {
        mockUserRepo = {
            getQueryBuilder: jest.fn(),
            save: jest.fn(),
        };

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                UsersService,
                { provide: UserRepository, useValue: mockUserRepo },
            ],
        }).compile();

        service = module.get<UsersService>(UsersService);
    });

    describe('createUser', () => {
        const dto: CreateUserDto = {
            email: 'test@example.com',
            password: 'Password123!', // Valid password
            firstName: 'John',
            lastName: 'Doe',
            phone: '1234567890',
            userType: UserType.CUSTOMER,
        };

        it('✓ successful user creation', async () => {
            const mockQueryBuilder = {
                where: jest.fn().mockReturnThis(),
                getOne: jest.fn().mockResolvedValue(null),
            };
            mockUserRepo.getQueryBuilder.mockReturnValue(mockQueryBuilder);
            mockUserRepo.save.mockImplementation((user) => Promise.resolve({ id: 'new-id', ...user }));

            const result = await service.createUser(dto);

            expect(result.id).toBe('new-id');
            expect(result.email).toBe(dto.email);
            expect(mockUserRepo.save).toHaveBeenCalled();
        });

        it('✓ duplicate email rejection', async () => {
            const mockQueryBuilder = {
                where: jest.fn().mockReturnThis(),
                getOne: jest.fn().mockResolvedValue({ id: 'existing-id' }),
            };
            mockUserRepo.getQueryBuilder.mockReturnValue(mockQueryBuilder);

            await expect(service.createUser(dto)).rejects.toThrow(ConflictException);
        });

        it('✓ invalid password rejection', async () => {
            const invalidDto = { ...dto, password: 'short' };

            await expect(service.createUser(invalidDto)).rejects.toThrow(BadRequestException);
        });
    });
});
