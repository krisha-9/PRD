import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository, SelectQueryBuilder } from 'typeorm';
import { SiteVisit } from '../entities/site-visit.entity';
import { SiteVisitRepository } from './site-visit.repository';
import { SiteVisitStatus } from '../enums/site-visit-status.enum';

describe('SiteVisitRepository', () => {
    let repository: SiteVisitRepository;
    let mockTypeormRepository: jest.Mocked<Repository<SiteVisit>>;
    let mockQueryBuilder: jest.Mocked<SelectQueryBuilder<SiteVisit>>;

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
                SiteVisitRepository,
                {
                    provide: getRepositoryToken(SiteVisit),
                    useValue: mockTypeormRepository,
                },
            ],
        }).compile();

        repository = module.get<SiteVisitRepository>(SiteVisitRepository);
    });

    it('should be defined', () => {
        expect(repository).toBeDefined();
    });

    it('✓ should find site visits by leadId', async () => {
        const mockVisits = [{ id: 'v-1', leadId: 'lead-1' }] as SiteVisit[];
        mockTypeormRepository.find.mockResolvedValue(mockVisits);

        const result = await repository.findByLead('lead-1');

        expect(mockTypeormRepository.find).toHaveBeenCalledWith({
            where: { leadId: 'lead-1' },
            order: { visitDate: 'DESC' },
        });
        expect(result).toEqual(mockVisits);
    });

    it('✓ should find site visits by assignedUserId', async () => {
        const mockVisits = [{ id: 'v-1', assignedUserId: 'user-1' }] as SiteVisit[];
        mockTypeormRepository.find.mockResolvedValue(mockVisits);

        const result = await repository.findByAssignedUser('user-1');

        expect(mockTypeormRepository.find).toHaveBeenCalledWith({
            where: { assignedUserId: 'user-1' },
            order: { visitDate: 'DESC' },
        });
        expect(result).toEqual(mockVisits);
    });

    it('✓ should find upcoming site visits', async () => {
        const mockVisits = [{ id: 'v-1', status: SiteVisitStatus.SCHEDULED }] as SiteVisit[];
        mockQueryBuilder.getMany.mockResolvedValue(mockVisits);

        const result = await repository.findUpcomingVisits();

        expect(mockTypeormRepository.createQueryBuilder).toHaveBeenCalledWith('sv');
        expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith('sv.status IN (:...statuses)', expect.any(Object));
        expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith('sv.visitDate >= :now', expect.any(Object));
        expect(result).toEqual(mockVisits);
    });

    it('✓ should find completed site visits', async () => {
        const mockVisits = [{ id: 'v-1', status: SiteVisitStatus.COMPLETED }] as SiteVisit[];
        mockTypeormRepository.find.mockResolvedValue(mockVisits);

        const result = await repository.findCompletedVisits();

        expect(mockTypeormRepository.find).toHaveBeenCalledWith({
            where: { status: SiteVisitStatus.COMPLETED },
            order: { visitDate: 'DESC' },
        });
        expect(result).toEqual(mockVisits);
    });

    it('✓ should find no shows', async () => {
        const mockVisits = [{ id: 'v-1', status: SiteVisitStatus.NO_SHOW }] as SiteVisit[];
        mockTypeormRepository.find.mockResolvedValue(mockVisits);

        const result = await repository.findNoShows();

        expect(mockTypeormRepository.find).toHaveBeenCalledWith({
            where: { status: SiteVisitStatus.NO_SHOW },
            order: { visitDate: 'DESC' },
        });
        expect(result).toEqual(mockVisits);
    });

    describe('search and paginate', () => {
        it('✓ should construct search queries properly and call search', async () => {
            const filters = {
                leadId: 'lead-1',
                assignedUserId: 'user-1',
                status: SiteVisitStatus.CONFIRMED,
            };
            mockQueryBuilder.getMany.mockResolvedValue([]);

            await repository.search(filters);

            expect(mockTypeormRepository.createQueryBuilder).toHaveBeenCalledWith('siteVisit');
            expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith('siteVisit.deletedAt IS NULL');
            expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith('siteVisit.leadId = :leadId', { leadId: filters.leadId });
            expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith('siteVisit.assignedUserId = :assignedUserId', { assignedUserId: filters.assignedUserId });
            expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith('siteVisit.status = :status', { status: filters.status });
        });

        it('✓ should paginate properly using skip and take offset options', async () => {
            const filters = { page: 2, limit: 10 };
            const mockVisits = [{ id: 'v-1' }] as SiteVisit[];
            mockQueryBuilder.getManyAndCount.mockResolvedValue([mockVisits, 30]);

            const result = await repository.paginate(filters);

            expect(mockQueryBuilder.skip).toHaveBeenCalledWith(10);
            expect(mockQueryBuilder.take).toHaveBeenCalledWith(10);
            expect(mockQueryBuilder.orderBy).toHaveBeenCalledWith('siteVisit.visitDate', 'DESC');
            expect(result).toEqual({ items: mockVisits, total: 30 });
        });
    });
});
