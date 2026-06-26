import { Controller, Post, Patch, Delete, Get, Body, Param, Query, UseGuards, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { UsersService } from '../services/users.service';
import { CreateUserDto } from '../dto/create-user.dto';
import { UpdateUserDto } from '../dto/update-user.dto';
import { UserSearchFilters } from '../dto/user-search-filters.dto';
import { UserPaginationFilters } from '../dto/user-pagination-filters.dto';
import { UserResponseDto } from '../dto/user-response.dto';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { PermissionsGuard } from '../guards/permissions.guard';
import { Permissions } from '../decorators/permissions.decorator';
import { UserStatus } from '../enums/user-status.enum';
import { UserType } from '../enums/user-type.enum';

@ApiTags('Users')
@Controller({ path: 'users', version: '1' })
@UseGuards(JwtAuthGuard, PermissionsGuard)
@ApiBearerAuth()
export class UsersController {
    constructor(private readonly usersService: UsersService) {}

    @Post()
    @Permissions('users:create')
    @ApiOperation({
        summary: 'Create or invite a new user',
        description: 'Requires users:create permission'
    })
    @ApiResponse({ status: HttpStatus.CREATED, type: UserResponseDto, description: 'User successfully created.' })
    @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Validation failed.' })
    @ApiResponse({ status: HttpStatus.CONFLICT, description: 'Email already registered.' })
    async createUser(@Body() dto: CreateUserDto): Promise<UserResponseDto> {
        return this.usersService.createUser(dto);
    }

    @Patch(':id')
    @Permissions('users:update')
    @ApiOperation({
        summary: 'Update an existing user\'s details',
        description: 'Requires users:update permission'
    })
    @ApiResponse({ status: HttpStatus.OK, type: UserResponseDto, description: 'User updated successfully.' })
    @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'User not found.' })
    async updateUser(@Param('id') id: string, @Body() dto: UpdateUserDto): Promise<UserResponseDto> {
        return this.usersService.updateUser(id, dto);
    }

    @Delete(':id')
    @Permissions('users:delete')
    @ApiOperation({
        summary: 'Soft-delete a user',
        description: 'Requires users:delete permission'
    })
    @ApiResponse({ status: HttpStatus.OK, description: 'User successfully soft-deleted.' })
    @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'User not found.' })
    async deleteUser(@Param('id') id: string): Promise<void> {
        await this.usersService.softDeleteUser(id);
    }

    @Get(':id')
    @Permissions('users:read')
    @ApiOperation({
        summary: 'Retrieve a user by ID',
        description: 'Requires users:read permission'
    })
    @ApiResponse({ status: HttpStatus.OK, type: UserResponseDto, description: 'User found.' })
    @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'User not found.' })
    async getUser(@Param('id') id: string): Promise<UserResponseDto> {
        return this.usersService.getUser(id);
    }

    @Get()
    @Permissions('users:read')
    @ApiOperation({
        summary: 'Search and paginate active users',
        description: 'Requires users:read permission'
    })
    @ApiQuery({ name: 'email', required: false, type: String })
    @ApiQuery({ name: 'firstName', required: false, type: String })
    @ApiQuery({ name: 'lastName', required: false, type: String })
    @ApiQuery({ name: 'status', required: false, enum: UserStatus })
    @ApiQuery({ name: 'userType', required: false, enum: UserType })
    @ApiQuery({ name: 'page', required: false, type: Number })
    @ApiQuery({ name: 'limit', required: false, type: Number })
    @ApiResponse({ status: HttpStatus.OK, description: 'Paginated user search results.' })
    async searchUsers(
        @Query() filters: UserSearchFilters,
        @Query() pagination: UserPaginationFilters
    ): Promise<{ items: UserResponseDto[]; total: number }> {
        return this.usersService.searchUsers(filters, pagination);
    }
}
