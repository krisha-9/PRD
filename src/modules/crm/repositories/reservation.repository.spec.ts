import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UnitReservation } from '../entities/unit-reservation.entity';
import { ReservationRepository } from './reservation.repository';
import { ReservationStatus } from '../enums/reservation-status.enum';

describe('ReservationRepository', () => {
    let repository: ReservationRepository;
    let mockTypeormRepository: jest.Mocked<Repository<UnitReservation>>;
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
                ReservationRepository,
                {
                    provide: getRepositoryToken(UnitReservation),
                    useValue: mockTypeormRepository,
                },
            ],
        }).compile();

        repository = module.get<ReservationRepository>(ReservationRepository);
    });

    it('should be defined', () => {
        expect(repository).toBeDefined();
    });

    it('✓ should find active reservations', async () => {
        const mockRes = [{ id: 'res-1', status: ReservationStatus.ACTIVE }] as UnitReservation[];
        mockTypeormRepository.find.mockResolvedValue(mockRes);

        const result = await repository.findActiveReservations();

        expect(mockTypeormRepository.find).toHaveBeenCalledWith({
            where: { status: ReservationStatus.ACTIVE },
        });
        expect(result).toEqual(mockRes);
    });

    it('✓ should find expired reservations', async () => {
        const mockRes = [{ id: 'res-1', status: ReservationStatus.ACTIVE }] as UnitReservation[];
        mockTypeormRepository.find.mockResolvedValue(mockRes);

        const result = await repository.findExpiredReservations();

        expect(mockTypeormRepository.find).toHaveBeenCalledWith({
            where: {
                status: ReservationStatus.ACTIVE,
                reservationExpiryAt: expect.any(Object),
            },
        });
        expect(result).toEqual(mockRes);
    });
});
