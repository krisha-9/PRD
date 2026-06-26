import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository, SelectQueryBuilder } from 'typeorm';
import { FollowUp } from '../entities/follow-up.entity';
import { FollowUpRepository } from './follow-up.repository';
import { FollowUpStatus } from '../enums/follow-up-status.enum';
import { FollowUpType } from '../enums/follow-up-type.enum';

describe('FollowUpRepository', () => {
    let repository: FollowUpRepository;
    let mockTypeormRepository: jest.Mocked<Repository<FollowUp>>;
    let mockQueryBuilder: jest.Mocked<SelectQueryBuilder<FollowUp>>;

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
                FollowUpRepository,
                {
                    provide: getRepositoryToken(FollowUp),
                    useValue: mockTypeormRepository,
                },
            ],
        }).compile();

        repository = module.get<FollowUpRepository>(FollowUpRepository);
    });

    it('should be defined', () => {
        expect(repository).toBeDefined();
    });

    it('✓ should find follow-ups by leadId', async () => {
        const mockFollowUps = [{ id: 'f-1', leadId: 'lead-1' }] as FollowUp[];
        mockTypeormRepository.find.mockResolvedValue(mockFollowUps);

        const result = await repository.findByLead('lead-1');

        expect(mockTypeormRepository.find).toHaveBeenCalledWith({
            where: { leadId: 'lead-1' },
        });
        expect(result).toEqual(mockFollowUps);
    });

    it('✓ should find follow-ups by assignedUserId', async () => {
        const mockFollowUps = [{ id: 'f-1', assignedUserId: 'user-1' }] as FollowUp[];
        mockTypeormRepository.find.mockResolvedValue(mockFollowUps);

        const result = await repository.findByAssignedUser('user-1');

        expect(mockTypeormRepository.find).toHaveBeenCalledWith({
            where: { assignedUserId: 'user-1' },
        });
        expect(result).toEqual(mockFollowUps);
    });

    it('✓ should find pending follow-ups', async () => {
        const mockFollowUps = [{ id: 'f-1', status: FollowUpStatus.PENDING }] as FollowUp[];
        mockTypeormRepository.find.mockResolvedValue(mockFollowUps);

        const result = await repository.findPending();

        expect(mockTypeormRepository.find).toHaveBeenCalledWith({
            where: { status: FollowUpStatus.PENDING },
        });
        expect(result).toEqual(mockFollowUps);
    });

    it('✓ should find completed follow-ups', async () => {
        const mockFollowUps = [{ id: 'f-1', status: FollowUpStatus.COMPLETED }] as FollowUp[];
        mockTypeormRepository.find.mockResolvedValue(mockFollowUps);

        const result = await repository.findCompleted();

        expect(mockTypeormRepository.find).toHaveBeenCalledWith({
            where: { status: FollowUpStatus.COMPLETED },
        });
        expect(result).toEqual(mockFollowUps);
    });

    it('✓ should find missed follow-ups', async () => {
        const mockFollowUps = [{ id: 'f-1', status: FollowUpStatus.MISSED }] as FollowUp[];
        mockTypeormRepository.find.mockResolvedValue(mockFollowUps);

        const result = await repository.findMissed();

        expect(mockTypeormRepository.find).toHaveBeenCalledWith({
            where: { status: FollowUpStatus.MISSED },
        });
        expect(result).toEqual(mockFollowUps);
    });

    describe('search and paginate', () => {
        it('✓ should construct search queries properly and call search', async () => {
            const filters = {
                leadId: 'lead-1',
                assignedUserId: 'user-1',
                status: FollowUpStatus.PENDING,
                followUpType: FollowUpType.CALL,
            };
            mockQueryBuilder.getMany.mockResolvedValue([]);

            await repository.search(filters);

            expect(mockTypeormRepository.createQueryBuilder).toHaveBeenCalledWith('followUp');
            expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith('followUp.deletedAt IS NULL');
            expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith('followUp.leadId = :leadId', { leadId: filters.leadId });
            expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith('followUp.assignedUserId = :assignedUserId', { assignedUserId: filters.assignedUserId });
            expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith('followUp.status = :status', { status: filters.status });
            expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith('followUp.followUpType = :followUpType', { followUpType: filters.followUpType });
        });

        it('✓ should paginate properly using skip and take offset options', async () => {
            const filters = { page: 3, limit: 5 };
            const mockFollowUps = [{ id: 'f-1' }] as FollowUp[];
            mockQueryBuilder.getManyAndCount.mockResolvedValue([mockFollowUps, 20]);

            const result = await repository.paginate(filters);

            expect(mockQueryBuilder.skip).toHaveBeenCalledWith(10);
            expect(mockQueryBuilder.take).toHaveBeenCalledWith(5);
            expect(mockQueryBuilder.orderBy).toHaveBeenCalledWith('followUp.createdAt', 'DESC');
            expect(result).toEqual({ items: mockFollowUps, total: 20 });
        });
    });
});
