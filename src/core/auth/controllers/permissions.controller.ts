import { Controller, Post, Patch, Get, Body, Param, UseGuards, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { PermissionsService } from '../services/permissions.service';
import { CreatePermissionDto } from '../dto/create-permission.dto';
import { UpdatePermissionDto } from '../dto/update-permission.dto';
import { PermissionResponseDto } from '../dto/permission-response.dto';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { PermissionsGuard } from '../guards/permissions.guard';
import { Permissions } from '../decorators/permissions.decorator';

@ApiTags('Permissions')
@Controller({ path: 'permissions', version: '1' })
@UseGuards(JwtAuthGuard, PermissionsGuard)
@ApiBearerAuth()
export class PermissionsController {
    constructor(private readonly permissionsService: PermissionsService) {}

    @Post()
    @Permissions('permissions:create')
    @ApiOperation({
        summary: 'Create a new permission',
        description: 'Requires permissions:create permission'
    })
    @ApiResponse({ status: HttpStatus.CREATED, type: PermissionResponseDto, description: 'Permission created successfully.' })
    @ApiResponse({ status: HttpStatus.CONFLICT, description: 'Permission for resource and action already exists.' })
    async createPermission(@Body() dto: CreatePermissionDto): Promise<PermissionResponseDto> {
        return this.permissionsService.createPermission(dto);
    }

    @Patch(':id')
    @Permissions('permissions:update')
    @ApiOperation({
        summary: 'Update permission details',
        description: 'Requires permissions:update permission'
    })
    @ApiResponse({ status: HttpStatus.OK, type: PermissionResponseDto, description: 'Permission updated successfully.' })
    @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Permission not found.' })
    async updatePermission(
        @Param('id') id: string,
        @Body() dto: UpdatePermissionDto
    ): Promise<PermissionResponseDto> {
        return this.permissionsService.updatePermission(id, dto);
    }

    @Get(':id')
    @Permissions('permissions:read')
    @ApiOperation({
        summary: 'Get permission details by ID',
        description: 'Requires permissions:read permission'
    })
    @ApiResponse({ status: HttpStatus.OK, type: PermissionResponseDto, description: 'Permission found.' })
    @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Permission not found.' })
    async getPermission(@Param('id') id: string): Promise<PermissionResponseDto> {
        return this.permissionsService.getPermission(id);
    }

    @Post(':id/assign-to-role')
    @Permissions('permissions:assign')
    @ApiOperation({
        summary: 'Assign permission to a role',
        description: 'Requires permissions:assign permission'
    })
    @ApiResponse({ status: HttpStatus.OK, description: 'Permission assigned to role successfully.' })
    @ApiResponse({ status: HttpStatus.CONFLICT, description: 'Permission is already assigned to this role.' })
    async assignPermissionToRole(
        @Param('id') permissionId: string,
        @Body('roleId') roleId: string
    ): Promise<void> {
        await this.permissionsService.assignPermissionToRole(roleId, permissionId);
    }

    @Post(':id/revoke-from-role')
    @Permissions('permissions:revoke')
    @ApiOperation({
        summary: 'Revoke permission from a role',
        description: 'Requires permissions:revoke permission'
    })
    @ApiResponse({ status: HttpStatus.OK, description: 'Permission revoked from role successfully.' })
    @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Permission assignment not found.' })
    async revokePermissionFromRole(
        @Param('id') permissionId: string,
        @Body('roleId') roleId: string
    ): Promise<void> {
        await this.permissionsService.removePermissionFromRole(roleId, permissionId);
    }
}
