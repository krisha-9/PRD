import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Project } from '../entities/project.entity';
import { ProjectRepository } from './project.repository';
import { ProjectStatus } from '../enums/project-status.enum';

describe('ProjectRepository', () => {
    let repository: ProjectRepository;
    let mockTypeormRepository: jest.Mocked<Repository<Project>>;
    let mockQueryBuilder: any;

    beforeEach(async () => {
        mockQueryBuilder = {
            where: jest.fn().mockReturnThis(),
            andWhere: jest.fn().mockReturnThis(),
            orderBy: jest.fn().mockReturnThis(),
            skip: jest.fn().mockReturnThis(),
            take: jest.fn().mockReturnThis(),
            getMany: jest.fn(),
            getManyAndCount: jest.fn(),
        };

        mockTypeormRepository = {
            createQueryBuilder: jest.fn().mockReturnValue(mockQueryBuilder),
            metadata: {
                columns: [{ propertyName: 'deletedAt' }],
            },
            findOne: jest.fn(),
            find: jest.fn(),
            save: jest.fn(),
            update: jest.fn(),
        } as any;

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                ProjectRepository,
                {
                    provide: getRepositoryToken(Project),
                    useValue: mockTypeormRepository,
                },
            ],
        }).compile();

        repository = module.get<ProjectRepository>(ProjectRepository);
    });

    it('should be defined', () => {
        expect(repository).toBeDefined();
    });

    it('✓ should find project by projectCode', async () => {
        const mockProject = { id: 'p-1', projectCode: 'P-101' } as Project;
        mockTypeormRepository.findOne.mockResolvedValue(mockProject);

        const result = await repository.findByCode('P-101');

        expect(mockTypeormRepository.findOne).toHaveBeenCalledWith({
            where: { projectCode: 'P-101' },
        });
        expect(result).toEqual(mockProject);
    });

    it('✓ should search projects', async () => {
        const mockProjects = [{ id: 'p-1', name: 'Grand Park' }] as Project[];
        mockQueryBuilder.getMany.mockResolvedValue(mockProjects);

        const result = await repository.search({ name: 'Grand', status: ProjectStatus.ACTIVE });

        expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith('project.name ILIKE :name', { name: '%Grand%' });
        expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith('project.status = :status', { status: ProjectStatus.ACTIVE });
        expect(result).toEqual(mockProjects);
    });

    it('✓ should paginate projects', async () => {
        const mockProjects = [{ id: 'p-1', name: 'Grand Park' }] as Project[];
        mockQueryBuilder.getManyAndCount.mockResolvedValue([mockProjects, 1]);

        const result = await repository.paginate({ page: 1, limit: 10 });

        expect(mockQueryBuilder.skip).toHaveBeenCalledWith(0);
        expect(mockQueryBuilder.take).toHaveBeenCalledWith(10);
        expect(result).toEqual({ items: mockProjects, total: 1 });
    });
});
