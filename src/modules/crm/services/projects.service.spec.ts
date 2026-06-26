import { Test, TestingModule } from '@nestjs/testing';
import { ProjectsService } from './projects.service';
import { ProjectRepository } from '../repositories/project.repository';
import { AuditEventRepository } from '../../../core/auth/repositories/audit-event.repository';
import { Project } from '../entities/project.entity';
import { ProjectStatus } from '../enums/project-status.enum';
import { BadRequestException, NotFoundException } from '@nestjs/common';

describe('ProjectsService', () => {
    let service: ProjectsService;
    let mockProjectRepo: any;
    let mockAuditEventRepo: any;

    beforeEach(async () => {
        mockProjectRepo = {
            findByCode: jest.fn(),
            save: jest.fn(),
            findById: jest.fn(),
            softDelete: jest.fn(),
            paginate: jest.fn(),
        };

        mockAuditEventRepo = {
            save: jest.fn(),
        };

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                ProjectsService,
                { provide: ProjectRepository, useValue: mockProjectRepo },
                { provide: AuditEventRepository, useValue: mockAuditEventRepo },
            ],
        }).compile();

        service = module.get<ProjectsService>(ProjectsService);
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('createProject', () => {
        it('✓ should create a new project and log audit event', async () => {
            mockProjectRepo.findByCode.mockResolvedValue(null);
            mockProjectRepo.save.mockImplementation((p) => Promise.resolve({ id: 'p-1', ...p }));

            const dto = {
                projectCode: 'P-101',
                name: 'Grand Horizon',
                status: ProjectStatus.ACTIVE,
            };

            const result = await service.createProject(dto, 'user-1');

            expect(result.id).toBe('p-1');
            expect(mockProjectRepo.save).toHaveBeenCalled();
            expect(mockAuditEventRepo.save).toHaveBeenCalledWith(
                expect.objectContaining({ action: 'PROJECT_CREATED' })
            );
        });

        it('✓ should throw BadRequestException if project code exists', async () => {
            mockProjectRepo.findByCode.mockResolvedValue({ id: 'p-1' } as Project);

            const dto = {
                projectCode: 'P-101',
                name: 'Grand Horizon',
            };

            await expect(service.createProject(dto, 'user-1')).rejects.toThrow(BadRequestException);
        });
    });

    describe('updateProject', () => {
        it('✓ should update project details', async () => {
            const project = { id: 'p-1', projectCode: 'P-101', name: 'Grand Horizon' } as Project;
            mockProjectRepo.findById.mockResolvedValue(project);
            mockProjectRepo.findByCode.mockResolvedValue(null);
            mockProjectRepo.save.mockImplementation((p) => Promise.resolve(p));

            const result = await service.updateProject('p-1', { name: 'Grand Horizon V2' }, 'user-1');

            expect(result.name).toBe('Grand Horizon V2');
            expect(mockAuditEventRepo.save).toHaveBeenCalledWith(
                expect.objectContaining({ action: 'PROJECT_UPDATED' })
            );
        });
    });

    describe('deleteProject', () => {
        it('✓ should soft delete project', async () => {
            mockProjectRepo.findById.mockResolvedValue({ id: 'p-1' } as Project);

            await service.deleteProject('p-1', 'user-1');

            expect(mockProjectRepo.softDelete).toHaveBeenCalledWith('p-1');
            expect(mockAuditEventRepo.save).toHaveBeenCalledWith(
                expect.objectContaining({ action: 'PROJECT_DELETED' })
            );
        });
    });
});
