import { Test, TestingModule } from '@nestjs/testing';
import { BookingsService } from './bookings.service';
import { BookingRepository } from '../repositories/booking.repository';
import { LeadRepository } from '../repositories/lead.repository';
import { NegotiationRepository } from '../repositories/negotiation.repository';
import { CustomersService } from './customers.service';
import { AuditEventRepository } from '../../../core/auth/repositories/audit-event.repository';
import { BookingStatus } from '../enums/booking-status.enum';
import { LeadStatus } from '../enums/lead-status.enum';
import { ConversionStatus } from '../enums/conversion-status.enum';
import { Booking } from '../entities/booking.entity';
import { Lead } from '../entities/lead.entity';
import { BadRequestException } from '@nestjs/common';
import { DataSource } from 'typeorm';

describe('BookingsService', () => {
    let service: BookingsService;
    let mockBookingRepo: any;
    let mockLeadRepo: any;
    let mockNegotiationRepo: any;
    let mockCustomersService: any;
    let mockAuditEventRepo: any;
    let mockConnectionQuery: jest.Mock;
    let mockDataSource: any;

    let mockManagerFindOne: jest.Mock;
    let mockManagerSave: jest.Mock;
    let mockManagerCreateQueryBuilder: jest.Mock;
    let mockManagerGetOne: jest.Mock;

    beforeEach(async () => {
        mockConnectionQuery = jest.fn();
        mockBookingRepo = {
            findById: jest.fn(),
            save: jest.fn(),
            paginate: jest.fn(),
            getQueryBuilder: jest.fn().mockReturnValue({
                connection: {
                    query: mockConnectionQuery,
                },
                where: jest.fn().mockReturnThis(),
                andWhere: jest.fn().mockReturnThis(),
                getOne: jest.fn(),
            }),
        };
        mockLeadRepo = {
            findById: jest.fn(),
            save: jest.fn(),
        };
        mockNegotiationRepo = {
            findById: jest.fn(),
        };
        mockCustomersService = {
            createCustomer: jest.fn(),
        };
        mockAuditEventRepo = {
            save: jest.fn(),
        };

        mockManagerFindOne = jest.fn();
        mockManagerSave = jest.fn();
        mockManagerGetOne = jest.fn();
        mockManagerCreateQueryBuilder = jest.fn().mockReturnValue({
            setLock: jest.fn().mockReturnThis(),
            where: jest.fn().mockReturnThis(),
            andWhere: jest.fn().mockReturnThis(),
            getOne: mockManagerGetOne,
        });

        mockDataSource = {
            createQueryRunner: jest.fn().mockReturnValue({
                connect: jest.fn(),
                startTransaction: jest.fn(),
                commitTransaction: jest.fn(),
                rollbackTransaction: jest.fn(),
                release: jest.fn(),
                manager: {
                    findOne: mockManagerFindOne,
                    save: mockManagerSave,
                    createQueryBuilder: mockManagerCreateQueryBuilder,
                },
            }),
        };

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                BookingsService,
                { provide: BookingRepository, useValue: mockBookingRepo },
                { provide: LeadRepository, useValue: mockLeadRepo },
                { provide: NegotiationRepository, useValue: mockNegotiationRepo },
                { provide: CustomersService, useValue: mockCustomersService },
                { provide: AuditEventRepository, useValue: mockAuditEventRepo },
                { provide: DataSource, useValue: mockDataSource },
            ],
        }).compile();

        service = module.get<BookingsService>(BookingsService);
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('createBooking', () => {
        it('✓ should create pending booking and update lead conversion status', async () => {
            mockConnectionQuery.mockResolvedValue([{ val: '1' }]);
            mockLeadRepo.findById.mockResolvedValue({ id: 'lead-1', status: LeadStatus.NEGOTIATION } as Lead);
            mockBookingRepo.save.mockImplementation((b) => Promise.resolve({ id: 'b-1', ...b }));

            const dto = {
                leadId: 'lead-1',
                projectId: 'project-1',
                unitId: 'unit-1',
                tokenAmount: 100000,
                remarks: 'Token lock',
            };

            const result = await service.createBooking(dto, 'user-1');

            expect(result.bookingStatus).toBe(BookingStatus.PENDING);
            expect(result.bookingNumber).toContain('BK-');
            expect(mockLeadRepo.save).toHaveBeenCalledWith(
                expect.objectContaining({ conversionStatus: ConversionStatus.BOOKING_IN_PROGRESS })
            );
            expect(mockAuditEventRepo.save).toHaveBeenCalledWith(
                expect.objectContaining({ action: 'BOOKING_CREATED' })
            );
        });
    });

    describe('confirmBooking', () => {
        it('✓ should confirm booking, verify unit availability, and convert lead to customer', async () => {
            const booking = {
                id: 'b-1',
                leadId: 'lead-1',
                unitId: 'unit-1',
                bookingStatus: BookingStatus.PENDING,
                bookingNumber: 'BK-2026-000001',
            } as Booking;
            const lead = { id: 'lead-1' } as Lead;

            mockManagerFindOne.mockImplementation((entityClass, options) => {
                if (entityClass === Booking) {
                    return Promise.resolve(booking);
                }
                if (entityClass === Lead) {
                    return Promise.resolve(lead);
                }
                return Promise.resolve(null);
            });

            mockManagerSave.mockImplementation((entity) => Promise.resolve(entity));
            mockCustomersService.createCustomer.mockResolvedValue({ id: 'cust-1' });

            // Mock verifyUnitAvailability returning no conflict
            mockManagerGetOne.mockResolvedValue(null);

            const result = await service.confirmBooking('b-1', 'user-1');

            expect(result.bookingStatus).toBe(BookingStatus.BOOKED);
            expect(mockCustomersService.createCustomer).toHaveBeenCalledWith(
                'lead-1',
                'b-1',
                'user-1',
                expect.any(Object),
                expect.any(String)
            );
            expect(mockManagerSave).toHaveBeenCalledWith(
                expect.objectContaining({
                    status: LeadStatus.CUSTOMER_CONVERTED,
                    conversionStatus: ConversionStatus.CONVERTED,
                })
            );
        });

        it('✓ should reject confirmation if unit is already booked', async () => {
            const booking = {
                id: 'b-1',
                leadId: 'lead-1',
                unitId: 'unit-1',
                bookingStatus: BookingStatus.PENDING,
                bookingNumber: 'BK-2026-000001',
            } as Booking;

            mockManagerFindOne.mockImplementation((entityClass, options) => {
                if (entityClass === Booking) {
                    return Promise.resolve(booking);
                }
                return Promise.resolve(null);
            });

            // Mock verifyUnitAvailability returning an active booking
            mockManagerGetOne.mockResolvedValue({ id: 'b-other', bookingNumber: 'BK-2026-000002' });

            await expect(service.confirmBooking('b-1', 'user-1')).rejects.toThrow(BadRequestException);
        });
    });

    describe('cancelBooking', () => {
        it('✓ should cancel booking and update lead conversion status to LOST', async () => {
            const booking = {
                id: 'b-1',
                leadId: 'lead-1',
                bookingStatus: BookingStatus.PENDING,
            } as Booking;
            mockBookingRepo.findById.mockResolvedValue(booking);
            mockBookingRepo.save.mockImplementation((b) => Promise.resolve(b));
            mockLeadRepo.findById.mockResolvedValue({ id: 'lead-1' } as Lead);

            const result = await service.cancelBooking('b-1', 'user-1');

            expect(result.bookingStatus).toBe(BookingStatus.CANCELLED);
            expect(mockLeadRepo.save).toHaveBeenCalledWith(
                expect.objectContaining({
                    status: LeadStatus.LOST,
                    conversionStatus: ConversionStatus.LOST,
                })
            );
            expect(mockAuditEventRepo.save).toHaveBeenCalledWith(
                expect.objectContaining({ action: 'BOOKING_CANCELLED' })
            );
        });
    });
});
