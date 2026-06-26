import { Controller, Post, Patch, Delete, Get, Body, Param, UseGuards, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { RolesService } from '../services/roles.service';
import { CreateRoleDto } from '../dto/create-role.dto';
import { UpdateRoleDto } from '../dto/update-role.dto';
import { RoleResponseDto } from '../dto/role-response.dto';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { PermissionsGuard } from '../guards/permissions.guard';
import { Permissions } from '../decorators/permissions.decorator';

@ApiTags('Roles')
@Controller({ path: 'roles', version: '1' })
@UseGuards(JwtAuthGuard, PermissionsGuard)
@ApiBearerAuth()
export class RolesController {
    constructor(private readonly rolesService: RolesService) {}

    @Post()
    @Permissions('roles:create')
    @ApiOperation({
        summary: 'Create a new role',
        description: 'Requires roles:create permission'
    })
    @ApiResponse({ status: HttpStatus.CREATED, type: RoleResponseDto, description: 'Role created successfully.' })
    @ApiResponse({ status: HttpStatus.CONFLICT, description: 'Role code already exists.' })
    async createRole(@Body() dto: CreateRoleDto): Promise<RoleResponseDto> {
        return this.rolesService.createRole(dto);
    }

    @Patch(':id')
    @Permissions('roles:update')
    @ApiOperation({
        summary: 'Update role details',
        description: 'Requires roles:update permission'
    })
    @ApiResponse({ status: HttpStatus.OK, type: RoleResponseDto, description: 'Role updated successfully.' })
    @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Role not found.' })
    async updateRole(@Param('id') id: string, @Body() dto: UpdateRoleDto): Promise<RoleResponseDto> {
        return this.rolesService.updateRole(id, dto);
    }

    @Delete(':id')
    @Permissions('roles:delete')
    @ApiOperation({
        summary: 'Soft-delete a role',
        description: 'Requires roles:delete permission'
    })
    @ApiResponse({ status: HttpStatus.OK, description: 'Role soft-deleted successfully.' })
    @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Role not found.' })
    async deleteRole(@Param('id') id: string): Promise<void> {
        await this.rolesService.deleteRole(id);
    }

    @Get(':id')
    @Permissions('roles:read')
    @ApiOperation({
        summary: 'Get role by ID',
        description: 'Requires roles:read permission'
    })
    @ApiResponse({ status: HttpStatus.OK, type: RoleResponseDto, description: 'Role found.' })
    @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Role not found.' })
    async getRole(@Param('id') id: string): Promise<RoleResponseDto> {
        return this.rolesService.getRole(id);
    }

    @Post(':id/assign')
    @Permissions('roles:assign')
    @ApiOperation({
        summary: 'Assign role to a user',
        description: 'Requires roles:assign permission'
    })
    @ApiResponse({ status: HttpStatus.OK, description: 'Role assigned successfully.' })
    @ApiResponse({ status: HttpStatus.CONFLICT, description: 'Role is already assigned to this user.' })
    async assignRole(
        @Param('id') roleId: string,
        @Body('userId') userId: string
    ): Promise<void> {
        await this.rolesService.assignRoleToUser(userId, roleId);
    }

    @Post(':id/revoke')
    @Permissions('roles:revoke')
    @ApiOperation({
        summary: 'Revoke role from a user',
        description: 'Requires roles:revoke permission'
    })
    @ApiResponse({ status: HttpStatus.OK, description: 'Role revoked successfully.' })
    @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Role assignment not found.' })
    async revokeRole(
        @Param('id') roleId: string,
        @Body('userId') userId: string
    ): Promise<void> {
        await this.rolesService.removeRoleFromUser(userId, roleId);
    }
}
