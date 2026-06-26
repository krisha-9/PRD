import { Test, TestingModule } from '@nestjs/testing';
import { BookingsController } from './bookings.controller';
import { BookingsService } from '../services/bookings.service';
import { CreateBookingDto } from '../dto/create-booking.dto';
import { Booking } from '../entities/booking.entity';
import { BookingStatus } from '../enums/booking-status.enum';
import { Request } from 'express';
import { JwtAuthGuard } from '../../../core/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../../core/auth/guards/permissions.guard';

describe('BookingsController', () => {
    let controller: BookingsController;
    let mockBookingsService: any;

    beforeEach(async () => {
        mockBookingsService = {
            createBooking: jest.fn(),
            searchBookings: jest.fn(),
            getBooking: jest.fn(),
            updateBooking: jest.fn(),
            confirmBooking: jest.fn(),
            cancelBooking: jest.fn(),
            refundBooking: jest.fn(),
        };

        const module: TestingModule = await Test.createTestingModule({
            controllers: [BookingsController],
            providers: [
                { provide: BookingsService, useValue: mockBookingsService },
            ],
        })
        .overrideGuard(JwtAuthGuard)
        .useValue({ canActivate: () => true })
        .overrideGuard(PermissionsGuard)
        .useValue({ canActivate: () => true })
        .compile();

        controller = module.get<BookingsController>(BookingsController);
    });

    const mockRequest = {
        user: {
            sub: 'user-uuid',
        },
    } as unknown as Request;

    it('should be defined', () => {
        expect(controller).toBeDefined();
    });

    it('✓ create', async () => {
        const dto: CreateBookingDto = { leadId: 'lead-uuid' };
        const mockBooking = { id: 'booking-uuid', bookingStatus: BookingStatus.PENDING } as Booking;
        mockBookingsService.createBooking.mockResolvedValue(mockBooking);

        const result = await controller.create(dto, mockRequest);

        expect(mockBookingsService.createBooking).toHaveBeenCalledWith(dto, 'user-uuid');
        expect(result).toEqual(mockBooking);
    });

    it('✓ confirm', async () => {
        const mockBooking = { id: 'booking-uuid', bookingStatus: BookingStatus.BOOKED } as Booking;
        mockBookingsService.confirmBooking.mockResolvedValue(mockBooking);

        const result = await controller.confirm('booking-uuid', mockRequest);

        expect(mockBookingsService.confirmBooking).toHaveBeenCalledWith('booking-uuid', 'user-uuid');
        expect(result).toEqual(mockBooking);
    });
});
