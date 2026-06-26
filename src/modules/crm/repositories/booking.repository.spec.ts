import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository, SelectQueryBuilder } from 'typeorm';
import { Booking } from '../entities/booking.entity';
import { BookingRepository } from './booking.repository';
import { BookingStatus } from '../enums/booking-status.enum';

describe('BookingRepository', () => {
    let repository: BookingRepository;
    let mockTypeormRepository: jest.Mocked<Repository<Booking>>;
    let mockQueryBuilder: jest.Mocked<SelectQueryBuilder<Booking>>;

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
                BookingRepository,
                {
                    provide: getRepositoryToken(Booking),
                    useValue: mockTypeormRepository,
                },
            ],
        }).compile();

        repository = module.get<BookingRepository>(BookingRepository);
    });

    it('should be defined', () => {
        expect(repository).toBeDefined();
    });

    it('✓ should find booking by bookingNumber', async () => {
        const mockBooking = { id: 'b-1', bookingNumber: 'BK-2026-000001' } as Booking;
        mockTypeormRepository.findOne.mockResolvedValue(mockBooking);

        const result = await repository.findByBookingNumber('BK-2026-000001');

        expect(mockTypeormRepository.findOne).toHaveBeenCalledWith({
            where: { bookingNumber: 'BK-2026-000001' },
        });
        expect(result).toEqual(mockBooking);
    });

    it('✓ should find bookings by leadId', async () => {
        const mockBookings = [{ id: 'b-1', leadId: 'lead-1' }] as Booking[];
        mockTypeormRepository.find.mockResolvedValue(mockBookings);

        const result = await repository.findByLead('lead-1');

        expect(mockTypeormRepository.find).toHaveBeenCalledWith({
            where: { leadId: 'lead-1' },
            order: { bookingDate: 'DESC' },
        });
        expect(result).toEqual(mockBookings);
    });

    it('✓ should find bookings by projectId', async () => {
        const mockBookings = [{ id: 'b-1', projectId: 'project-1' }] as Booking[];
        mockTypeormRepository.find.mockResolvedValue(mockBookings);

        const result = await repository.findByProject('project-1');

        expect(mockTypeormRepository.find).toHaveBeenCalledWith({
            where: { projectId: 'project-1' },
            order: { bookingDate: 'DESC' },
        });
        expect(result).toEqual(mockBookings);
    });

    it('✓ should find booked units', async () => {
        const mockBookings = [{ id: 'b-1', bookingStatus: BookingStatus.BOOKED }] as Booking[];
        mockTypeormRepository.find.mockResolvedValue(mockBookings);

        const result = await repository.findBookedUnits();

        expect(mockTypeormRepository.find).toHaveBeenCalledWith({
            where: { bookingStatus: BookingStatus.BOOKED },
        });
        expect(result).toEqual(mockBookings);
    });
});
