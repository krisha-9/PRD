import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Unit } from '../entities/unit.entity';
import { UnitRepository } from './unit.repository';
import { UnitStatus } from '../enums/unit-status.enum';

describe('UnitRepository', () => {
    let repository: UnitRepository;
    let mockTypeormRepository: jest.Mocked<Repository<Unit>>;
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
        } as any;

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                UnitRepository,
                {
                    provide: getRepositoryToken(Unit),
                    useValue: mockTypeormRepository,
                },
            ],
        }).compile();

        repository = module.get<UnitRepository>(UnitRepository);
    });

    it('should be defined', () => {
        expect(repository).toBeDefined();
    });

    it('✓ should find available units', async () => {
        const mockUnits = [{ id: 'u-1', status: UnitStatus.AVAILABLE }] as Unit[];
        mockTypeormRepository.find.mockResolvedValue(mockUnits);

        const result = await repository.findAvailableUnits();

        expect(mockTypeormRepository.find).toHaveBeenCalledWith({
            where: { status: UnitStatus.AVAILABLE },
        });
        expect(result).toEqual(mockUnits);
    });

    it('✓ should find booked units', async () => {
        const mockUnits = [{ id: 'u-2', status: UnitStatus.BOOKED }] as Unit[];
        mockTypeormRepository.find.mockResolvedValue(mockUnits);

        const result = await repository.findBookedUnits();

        expect(mockTypeormRepository.find).toHaveBeenCalledWith({
            where: { status: UnitStatus.BOOKED },
        });
        expect(result).toEqual(mockUnits);
    });

    it('✓ should find reserved units', async () => {
        const mockUnits = [{ id: 'u-3', status: UnitStatus.RESERVED }] as Unit[];
        mockTypeormRepository.find.mockResolvedValue(mockUnits);

        const result = await repository.findReservedUnits();

        expect(mockTypeormRepository.find).toHaveBeenCalledWith({
            where: { status: UnitStatus.RESERVED },
        });
        expect(result).toEqual(mockUnits);
    });

    it('✓ should find units by projectId', async () => {
        const mockUnits = [{ id: 'u-1', projectId: 'p-1' }] as Unit[];
        mockTypeormRepository.find.mockResolvedValue(mockUnits);

        const result = await repository.findByProject('p-1');

        expect(mockTypeormRepository.find).toHaveBeenCalledWith({
            where: { projectId: 'p-1' },
        });
        expect(result).toEqual(mockUnits);
    });
});
