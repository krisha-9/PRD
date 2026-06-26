import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository, SelectQueryBuilder } from 'typeorm';
import { Lead } from '../entities/lead.entity';
import { LeadRepository } from './lead.repository';
import { LeadStatus } from '../enums/lead-status.enum';
import { LeadSource } from '../enums/lead-source.enum';

describe('LeadRepository', () => {
    let repository: LeadRepository;
    let mockTypeormRepository: jest.Mocked<Repository<Lead>>;
    let mockQueryBuilder: jest.Mocked<SelectQueryBuilder<Lead>>;

    beforeEach(async () => {
        mockQueryBuilder = {
            where: jest.fn().mockReturnThis(),
            andWhere: jest.fn().mockReturnThis(),
            orderBy: jest.fn().mockReturnThis(),
            skip: jest.fn().mockReturnThis(),
            take: jest.fn().mockReturnThis(),
            getMany: jest.fn(),
            getManyAndCount: jest.fn(),
        } as any;

        mockTypeormRepository = {
            createQueryBuilder: jest.fn().mockReturnValue(mockQueryBuilder),
            metadata: {
                columns: [{ propertyName: 'deletedAt' }],
            },
            findOne: jest.fn(),
            find: jest.fn(),
            update: jest.fn(),
        } as any;

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                LeadRepository,
                {
                    provide: getRepositoryToken(Lead),
                    useValue: mockTypeormRepository,
                },
            ],
        }).compile();

        repository = module.get<LeadRepository>(LeadRepository);
    });

    it('should be defined', () => {
        expect(repository).toBeDefined();
    });

    it('✓ should find lead by leadNumber', async () => {
        const mockLead = { id: 'uuid-1', leadNumber: 'LEAD-000001' } as Lead;
        mockTypeormRepository.findOne.mockResolvedValue(mockLead);

        const result = await repository.findByLeadNumber('LEAD-000001');

        expect(mockTypeormRepository.findOne).toHaveBeenCalledWith({
            where: { leadNumber: 'LEAD-000001' },
        });
        expect(result).toEqual(mockLead);
    });

    it('✓ should find leads by status', async () => {
        const mockLeads = [{ id: 'uuid-1', status: LeadStatus.NEW }] as Lead[];
        mockTypeormRepository.find.mockResolvedValue(mockLeads);

        const result = await repository.findByStatus(LeadStatus.NEW);

        expect(mockTypeormRepository.find).toHaveBeenCalledWith({
            where: { status: LeadStatus.NEW },
        });
        expect(result).toEqual(mockLeads);
    });

    it('✓ should find leads by source', async () => {
        const mockLeads = [{ id: 'uuid-1', source: LeadSource.WEBSITE }] as Lead[];
        mockTypeormRepository.find.mockResolvedValue(mockLeads);

        const result = await repository.findBySource(LeadSource.WEBSITE);

        expect(mockTypeormRepository.find).toHaveBeenCalledWith({
            where: { source: LeadSource.WEBSITE },
        });
        expect(result).toEqual(mockLeads);
    });

    it('✓ should find assigned leads for a user', async () => {
        const mockLeads = [{ id: 'uuid-1', assignedToUserId: 'agent-id' }] as Lead[];
        mockTypeormRepository.find.mockResolvedValue(mockLeads);

        const result = await repository.findAssignedLeads('agent-id');

        expect(mockTypeormRepository.find).toHaveBeenCalledWith({
            where: { assignedToUserId: 'agent-id' },
        });
        expect(result).toEqual(mockLeads);
    });

    it('✓ should change status', async () => {
        await repository.changeStatus('lead-id', LeadStatus.ASSIGNED);
        expect(mockTypeormRepository.update).toHaveBeenCalledWith('lead-id', { status: LeadStatus.ASSIGNED });
    });

    describe('search and paginate', () => {
        it('✓ should construct search queries properly and call search', async () => {
            const filters = {
                email: 'test@example.com',
                phone: '12345678',
                source: LeadSource.FACEBOOK,
                status: LeadStatus.NEW,
                assignedToUserId: 'agent-id',
                leadOwnerId: 'owner-id',
            };
            mockQueryBuilder.getMany.mockResolvedValue([]);

            await repository.search(filters);

            expect(mockTypeormRepository.createQueryBuilder).toHaveBeenCalledWith('lead');
            expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith('lead.deletedAt IS NULL');
            expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith('lead.email = :email', { email: filters.email });
            expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith('lead.phone = :phone', { phone: filters.phone });
            expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith('lead.source = :source', { source: filters.source });
            expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith('lead.status = :status', { status: filters.status });
            expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith('lead.assignedToUserId = :assignedToUserId', { assignedToUserId: filters.assignedToUserId });
            expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith('lead.leadOwnerId = :leadOwnerId', { leadOwnerId: filters.leadOwnerId });
        });

        it('✓ should paginate properly using skip and take offset options', async () => {
            const filters = { page: 2, limit: 15 };
            const mockLeads = [{ id: 'lead-1' }] as Lead[];
            mockQueryBuilder.getManyAndCount.mockResolvedValue([mockLeads, 100]);

            const result = await repository.paginate(filters);

            expect(mockQueryBuilder.skip).toHaveBeenCalledWith(15);
            expect(mockQueryBuilder.take).toHaveBeenCalledWith(15);
            expect(mockQueryBuilder.orderBy).toHaveBeenCalledWith('lead.createdAt', 'DESC');
            expect(result).toEqual({ items: mockLeads, total: 100 });
        });
    });
});
