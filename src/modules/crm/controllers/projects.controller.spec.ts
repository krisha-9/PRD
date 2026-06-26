import { Test, TestingModule } from '@nestjs/testing';
import { ProjectsController } from './projects.controller';
import { ProjectsService } from '../services/projects.service';
import { JwtAuthGuard } from '../../../core/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../../core/auth/guards/permissions.guard';
import { CreateProjectDto } from '../dto/create-project.dto';
import { Project } from '../entities/project.entity';
import { Request } from 'express';

describe('ProjectsController', () => {
    let controller: ProjectsController;
    let mockProjectsService: any;

    beforeEach(async () => {
        mockProjectsService = {
            createProject: jest.fn(),
            searchProjects: jest.fn(),
            updateProject: jest.fn(),
            deleteProject: jest.fn(),
        };

        const module: TestingModule = await Test.createTestingModule({
            controllers: [ProjectsController],
            providers: [
                { provide: ProjectsService, useValue: mockProjectsService },
            ],
        })
        .overrideGuard(JwtAuthGuard)
        .useValue({ canActivate: () => true })
        .overrideGuard(PermissionsGuard)
        .useValue({ canActivate: () => true })
        .compile();

        controller = module.get<ProjectsController>(ProjectsController);
    });

    const mockRequest = {
        user: { sub: 'user-uuid' },
    } as unknown as Request;

    it('should be defined', () => {
        expect(controller).toBeDefined();
    });

    it('✓ create project', async () => {
        const dto: CreateProjectDto = { projectCode: 'P-1', name: 'Horizon' };
        const mockProject = { id: 'p-1', name: 'Horizon' } as Project;
        mockProjectsService.createProject.mockResolvedValue(mockProject);

        const result = await controller.create(dto, mockRequest);

        expect(mockProjectsService.createProject).toHaveBeenCalledWith(dto, 'user-uuid');
        expect(result).toEqual(mockProject);
    });
});
