import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { ProjectRepository } from '../repositories/project.repository';
import { Project } from '../entities/project.entity';
import { CreateProjectDto } from '../dto/create-project.dto';
import { UpdateProjectDto } from '../dto/update-project.dto';
import { AuditEventRepository } from '../../../core/auth/repositories/audit-event.repository';
import { AuditEventType } from '../../../core/auth/enums/audit-event-type.enum';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class ProjectsService {
    constructor(
        private readonly projectRepo: ProjectRepository,
        private readonly auditEventRepo: AuditEventRepository,
    ) {}

    async createProject(dto: CreateProjectDto, userId?: string): Promise<Project> {
        const existing = await this.projectRepo.findByCode(dto.projectCode);
        if (existing) {
            throw new BadRequestException(`Project code "${dto.projectCode}" is already in use`);
        }

        const project = new Project();
        project.projectCode = dto.projectCode;
        project.name = dto.name;
        project.description = dto.description;
        if (dto.status) project.status = dto.status;
        project.location = dto.location;
        if (dto.launchDate) project.launchDate = new Date(dto.launchDate);
        if (dto.completionDate) project.completionDate = new Date(dto.completionDate);
        project.createdBy = userId;

        const saved = await this.projectRepo.save(project);

        await this.logEvent(
            userId,
            'PROJECT_CREATED',
            saved.id,
            null,
            saved,
            uuidv4()
        );

        return saved;
    }

    async updateProject(id: string, dto: UpdateProjectDto, userId?: string): Promise<Project> {
        const project = await this.projectRepo.findById(id);
        if (!project) {
            throw new NotFoundException(`Project with ID ${id} not found`);
        }

        if (dto.projectCode && dto.projectCode !== project.projectCode) {
            const existing = await this.projectRepo.findByCode(dto.projectCode);
            if (existing) {
                throw new BadRequestException(`Project code "${dto.projectCode}" is already in use`);
            }
        }

        const beforeState = { ...project };

        if (dto.projectCode !== undefined) project.projectCode = dto.projectCode;
        if (dto.name !== undefined) project.name = dto.name;
        if (dto.description !== undefined) project.description = dto.description;
        if (dto.status !== undefined) project.status = dto.status;
        if (dto.location !== undefined) project.location = dto.location;
        if (dto.launchDate !== undefined) project.launchDate = dto.launchDate ? new Date(dto.launchDate) : undefined;
        if (dto.completionDate !== undefined) project.completionDate = dto.completionDate ? new Date(dto.completionDate) : undefined;
        project.updatedBy = userId;

        const saved = await this.projectRepo.save(project);

        await this.logEvent(
            userId,
            'PROJECT_UPDATED',
            saved.id,
            beforeState,
            saved,
            uuidv4()
        );

        return saved;
    }

    async deleteProject(id: string, userId?: string): Promise<void> {
        const project = await this.projectRepo.findById(id);
        if (!project) {
            throw new NotFoundException(`Project with ID ${id} not found`);
        }

        const beforeState = { ...project };
        await this.projectRepo.softDelete(id);

        await this.logEvent(
            userId,
            'PROJECT_DELETED',
            id,
            beforeState,
            null,
            uuidv4()
        );
    }

    async searchProjects(filters: any): Promise<{ items: Project[]; total: number }> {
        return this.projectRepo.paginate(filters);
    }

    private async logEvent(
        userId: string | undefined,
        action: string,
        entityId: string,
        beforeState: any,
        afterState: any,
        correlationId: string
    ) {
        try {
            await this.auditEventRepo.save({
                eventType: AuditEventType.CRM_EVENT,
                module: 'CRM',
                action,
                entityType: 'Project',
                entityId,
                userId,
                correlationId,
                metadata: {
                    beforeState,
                    afterState,
                    timestamp: new Date().toISOString(),
                },
            } as any);
        } catch (err) {
            // Suppress error
        }
    }
}
