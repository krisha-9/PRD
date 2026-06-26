import { Injectable, BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { UserRepository } from '../repositories/user.repository';
import { User } from '../entities/user.entity';
import { CreateUserDto } from '../dto/create-user.dto';
import { UpdateUserDto } from '../dto/update-user.dto';
import { UserSearchFilters } from '../dto/user-search-filters.dto';
import { UserPaginationFilters } from '../dto/user-pagination-filters.dto';
import { validatePasswordStrength } from '../validators/password-strength.validator';
import * as bcrypt from 'bcrypt';

@Injectable()
export class UsersService {
    constructor(private readonly userRepo: UserRepository) {}

    /**
     * Creates a new user after validating password complexity and email uniqueness.
     */
    async createUser(dto: CreateUserDto): Promise<User> {
        if (!validatePasswordStrength(dto.password)) {
            throw new BadRequestException('Password does not meet complexity requirements');
        }

        const existingUser = await this.userRepo.getQueryBuilder('user')
            .where('user.email = :email', { email: dto.email })
            .getOne();

        if (existingUser) {
            throw new ConflictException('Email already registered');
        }

        const user = new User();
        user.email = dto.email;
        user.passwordHash = await bcrypt.hash(dto.password, 12);
        user.firstName = dto.firstName;
        user.lastName = dto.lastName;
        user.employeeCode = dto.employeeCode;
        user.phone = dto.phone;
        user.status = dto.status || user.status;
        user.userType = dto.userType;

        return this.userRepo.save(user);
    }

    /**
     * Updates an existing active user's details.
     */
    async updateUser(id: string, dto: UpdateUserDto): Promise<User> {
        const user = await this.getUser(id);

        if (dto.password) {
            if (!validatePasswordStrength(dto.password)) {
                throw new BadRequestException('Password does not meet complexity requirements');
            }
            user.passwordHash = await bcrypt.hash(dto.password, 12);
        }

        if (dto.email && dto.email !== user.email) {
            const existingEmail = await this.userRepo.getQueryBuilder('user')
                .where('user.email = :email', { email: dto.email })
                .getOne();
            if (existingEmail) {
                throw new ConflictException('Email already registered');
            }
            user.email = dto.email;
        }

        if (dto.firstName !== undefined) user.firstName = dto.firstName;
        if (dto.lastName !== undefined) user.lastName = dto.lastName;
        if (dto.employeeCode !== undefined) user.employeeCode = dto.employeeCode;
        if (dto.phone !== undefined) user.phone = dto.phone;
        if (dto.status !== undefined) user.status = dto.status;
        if (dto.userType !== undefined) user.userType = dto.userType;

        return this.userRepo.save(user);
    }

    /**
     * Soft-deletes a user from the system.
     */
    async softDeleteUser(id: string): Promise<void> {
        const user = await this.getUser(id);
        await this.userRepo.softDelete(user.id);
    }

    /**
     * Retrieves an active user by ID.
     */
    async getUser(id: string): Promise<User> {
        const user = await this.userRepo.findById(id);
        if (!user) {
            throw new NotFoundException(`User with ID ${id} not found`);
        }
        return user;
    }

    /**
     * Performs a paginated search of users.
     */
    async searchUsers(
        filters: UserSearchFilters,
        pagination: UserPaginationFilters
    ): Promise<{ items: User[]; total: number }> {
        const qb = this.userRepo.getQueryBuilder('user');

        if (filters.email) {
            qb.andWhere('user.email LIKE :email', { email: `%${filters.email}%` });
        }
        if (filters.firstName) {
            qb.andWhere('user.firstName LIKE :firstName', { firstName: `%${filters.firstName}%` });
        }
        if (filters.lastName) {
            qb.andWhere('user.lastName LIKE :lastName', { lastName: `%${filters.lastName}%` });
        }
        if (filters.status) {
            qb.andWhere('user.status = :status', { status: filters.status });
        }
        if (filters.userType) {
            qb.andWhere('user.userType = :userType', { userType: filters.userType });
        }

        const page = pagination.page || 1;
        const limit = pagination.limit || 10;
        const offset = (page - 1) * limit;

        qb.skip(offset).take(limit);

        const [items, total] = await qb.getManyAndCount();
        return { items, total };
    }
}
