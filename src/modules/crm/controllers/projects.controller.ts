import { Controller, Post, Get, Patch, Delete, Body, Param, Query, Req, UseGuards, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { Request } from 'express';
import { ProjectsService } from '../services/projects.service';
import { CreateProjectDto } from '../dto/create-project.dto';
import { UpdateProjectDto } from '../dto/update-project.dto';
import { Project } from '../entities/project.entity';
import { JwtAuthGuard } from '../../../core/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../../core/auth/guards/permissions.guard';
import { Permissions } from '../../../core/auth/decorators/permissions.decorator';

@ApiTags('Projects')
@Controller({ path: 'projects', version: '1' })
@UseGuards(JwtAuthGuard, PermissionsGuard)
@ApiBearerAuth()
export class ProjectsController {
    constructor(private readonly projectsService: ProjectsService) {}

    @Post()
    @Permissions('projects:create')
    @ApiOperation({
        summary: 'Create Project',
        description: 'Requires projects:create permission'
    })
    @ApiResponse({ status: HttpStatus.CREATED, description: 'Project created.' })
    async create(@Body() dto: CreateProjectDto, @Req() req: Request): Promise<Project> {
        const userId = (req.user as any)?.sub;
        return this.projectsService.createProject(dto, userId);
    }

    @Get()
    @Permissions('projects:read')
    @ApiOperation({
        summary: 'Search Projects',
        description: 'Requires projects:read permission'
    })
    @ApiQuery({ name: 'status', required: false })
    @ApiQuery({ name: 'name', required: false })
    @ApiQuery({ name: 'projectCode', required: false })
    @ApiQuery({ name: 'page', required: false })
    @ApiQuery({ name: 'limit', required: false })
    @ApiResponse({ status: HttpStatus.OK, description: 'Search results returned.' })
    async search(@Query() filters: any): Promise<{ items: Project[]; total: number }> {
        return this.projectsService.searchProjects(filters);
    }

    @Get(':id')
    @Permissions('projects:read')
    @ApiOperation({
        summary: 'Get Project Details',
        description: 'Requires projects:read permission'
    })
    @ApiResponse({ status: HttpStatus.OK, description: 'Project retrieved.' })
    @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Project not found.' })
    async getOne(@Param('id') id: string): Promise<Project> {
        const project = await this.projectsService.searchProjects({ id });
        if (project.items.length === 0) {
            throw new NotFoundException(`Project with ID ${id} not found`);
        }
        return project.items[0];
    }

    @Patch(':id')
    @Permissions('projects:update')
    @ApiOperation({
        summary: 'Update Project',
        description: 'Requires projects:update permission'
    })
    @ApiResponse({ status: HttpStatus.OK, description: 'Project updated.' })
    @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Project not found.' })
    async update(
        @Param('id') id: string,
        @Body() dto: UpdateProjectDto,
        @Req() req: Request
    ): Promise<Project> {
        const userId = (req.user as any)?.sub;
        return this.projectsService.updateProject(id, dto, userId);
    }

    @Delete(':id')
    @Permissions('projects:delete')
    @ApiOperation({
        summary: 'Delete Project',
        description: 'Requires projects:delete permission'
    })
    @ApiResponse({ status: HttpStatus.OK, description: 'Project deleted.' })
    @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Project not found.' })
    async delete(@Param('id') id: string, @Req() req: Request): Promise<void> {
        const userId = (req.user as any)?.sub;
        return this.projectsService.deleteProject(id, userId);
    }
}

// Helper to make sure NotFoundException is defined
import { NotFoundException } from '@nestjs/common';
