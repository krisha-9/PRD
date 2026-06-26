import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository, SelectQueryBuilder } from 'typeorm';
import { Negotiation } from '../entities/negotiation.entity';
import { NegotiationRepository } from './negotiation.repository';
import { NegotiationStatus } from '../enums/negotiation-status.enum';

describe('NegotiationRepository', () => {
    let repository: NegotiationRepository;
    let mockTypeormRepository: jest.Mocked<Repository<Negotiation>>;
    let mockQueryBuilder: jest.Mocked<SelectQueryBuilder<Negotiation>>;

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
                NegotiationRepository,
                {
                    provide: getRepositoryToken(Negotiation),
                    useValue: mockTypeormRepository,
                },
            ],
        }).compile();

        repository = module.get<NegotiationRepository>(NegotiationRepository);
    });

    it('should be defined', () => {
        expect(repository).toBeDefined();
    });

    it('✓ should find negotiations by leadId', async () => {
        const mockNegotiations = [{ id: 'n-1', leadId: 'lead-1' }] as Negotiation[];
        mockTypeormRepository.find.mockResolvedValue(mockNegotiations);

        const result = await repository.findByLead('lead-1');

        expect(mockTypeormRepository.find).toHaveBeenCalledWith({
            where: { leadId: 'lead-1' },
            order: { createdAt: 'DESC' },
        });
        expect(result).toEqual(mockNegotiations);
    });

    it('✓ should find open negotiations', async () => {
        const mockNegotiations = [{ id: 'n-1', status: NegotiationStatus.OPEN }] as Negotiation[];
        mockTypeormRepository.find.mockResolvedValue(mockNegotiations);

        const result = await repository.findOpenNegotiations();

        expect(mockTypeormRepository.find).toHaveBeenCalledWith({
            where: [
                { status: NegotiationStatus.OPEN },
                { status: NegotiationStatus.IN_PROGRESS },
            ],
            order: { createdAt: 'DESC' },
        });
        expect(result).toEqual(mockNegotiations);
    });

    it('✓ should find accepted negotiations', async () => {
        const mockNegotiations = [{ id: 'n-1', status: NegotiationStatus.ACCEPTED }] as Negotiation[];
        mockTypeormRepository.find.mockResolvedValue(mockNegotiations);

        const result = await repository.findAcceptedNegotiations();

        expect(mockTypeormRepository.find).toHaveBeenCalledWith({
            where: { status: NegotiationStatus.ACCEPTED },
            order: { createdAt: 'DESC' },
        });
        expect(result).toEqual(mockNegotiations);
    });

    describe('search and paginate', () => {
        it('✓ should construct search queries properly and call search', async () => {
            const filters = {
                leadId: 'lead-1',
                assignedUserId: 'user-1',
                status: NegotiationStatus.OPEN,
            };
            mockQueryBuilder.getMany.mockResolvedValue([]);

            await repository.search(filters);

            expect(mockTypeormRepository.createQueryBuilder).toHaveBeenCalledWith('negotiation');
            expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith('negotiation.deletedAt IS NULL');
            expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith('negotiation.leadId = :leadId', { leadId: filters.leadId });
            expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith('negotiation.assignedUserId = :assignedUserId', { assignedUserId: filters.assignedUserId });
            expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith('negotiation.status = :status', { status: filters.status });
        });

        it('✓ should paginate properly using skip and take offset options', async () => {
            const filters = { page: 2, limit: 10 };
            const mockNegotiations = [{ id: 'n-1' }] as Negotiation[];
            mockQueryBuilder.getManyAndCount.mockResolvedValue([mockNegotiations, 30]);

            const result = await repository.paginate(filters);

            expect(mockQueryBuilder.skip).toHaveBeenCalledWith(10);
            expect(mockQueryBuilder.take).toHaveBeenCalledWith(10);
            expect(mockQueryBuilder.orderBy).toHaveBeenCalledWith('negotiation.createdAt', 'DESC');
            expect(result).toEqual({ items: mockNegotiations, total: 30 });
        });
    });
});
