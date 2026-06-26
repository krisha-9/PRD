import { Test, TestingModule } from '@nestjs/testing';
import { ReservationsController } from './reservations.controller';
import { ReservationsService } from '../services/reservations.service';
import { JwtAuthGuard } from '../../../core/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../../core/auth/guards/permissions.guard';
import { UnitReservation } from '../entities/unit-reservation.entity';
import { Request } from 'express';

describe('ReservationsController', () => {
    let controller: ReservationsController;
    let mockReservationsService: any;

    beforeEach(async () => {
        mockReservationsService = {
            createReservation: jest.fn(),
            searchReservations: jest.fn(),
            confirmReservation: jest.fn(),
            cancelReservation: jest.fn(),
        };

        const module: TestingModule = await Test.createTestingModule({
            controllers: [ReservationsController],
            providers: [
                { provide: ReservationsService, useValue: mockReservationsService },
            ],
        })
        .overrideGuard(JwtAuthGuard)
        .useValue({ canActivate: () => true })
        .overrideGuard(PermissionsGuard)
        .useValue({ canActivate: () => true })
        .compile();

        controller = module.get<ReservationsController>(ReservationsController);
    });

    const mockRequest = {
        user: { sub: 'user-uuid' },
    } as unknown as Request;

    it('should be defined', () => {
        expect(controller).toBeDefined();
    });

    it('✓ create reservation', async () => {
        const mockRes = { id: 'r-1', reservationNumber: 'RES-101' } as UnitReservation;
        mockReservationsService.createReservation.mockResolvedValue(mockRes);

        const result = await controller.create({
            unitId: 'u-1',
            leadId: 'lead-1',
            reservationExpiryAt: new Date().toISOString(),
        }, mockRequest);

        expect(mockReservationsService.createReservation).toHaveBeenCalledWith(
            expect.objectContaining({ unitId: 'u-1' }),
            'user-uuid'
        );
        expect(result).toEqual(mockRes);
    });

    it('✓ confirm reservation', async () => {
        const mockRes = { id: 'r-1', status: 'CONFIRMED' } as any;
        mockReservationsService.confirmReservation.mockResolvedValue(mockRes);

        const result = await controller.confirm('r-1', mockRequest);

        expect(mockReservationsService.confirmReservation).toHaveBeenCalledWith('r-1', 'user-uuid');
        expect(result).toEqual(mockRes);
    });

    it('✓ cancel reservation', async () => {
        const mockRes = { id: 'r-1', status: 'CANCELLED' } as any;
        mockReservationsService.cancelReservation.mockResolvedValue(mockRes);

        const result = await controller.cancel('r-1', mockRequest);

        expect(mockReservationsService.cancelReservation).toHaveBeenCalledWith('r-1', 'user-uuid');
        expect(result).toEqual(mockRes);
    });
});
