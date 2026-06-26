import { Test, TestingModule } from '@nestjs/testing';
import { RegistrationsService } from './registrations.service';
import { RegistrationRepository } from '../repositories/registration.repository';
import { AgreementRepository } from '../repositories/agreement.repository';
import { PossessionRepository } from '../repositories/possession.repository';
import { LegalTimelineEventRepository } from '../repositories/legal-timeline-event.repository';
import { BookingRepository } from '../repositories/booking.repository';
import { AuditEventRepository } from '../../../core/auth/repositories/audit-event.repository';
import { LegalEventPublisher } from './legal-event.publisher';
import { DataSource } from 'typeorm';
import { Registration } from '../entities/registration.entity';
import { RegistrationStatus } from '../enums/registration-status.enum';
import { Agreement } from '../entities/agreement.entity';
import { Possession } from '../entities/possession.entity';
import { Booking } from '../entities/booking.entity';
import { BadRequestException, NotFoundException, ConflictException } from '@nestjs/common';

describe('RegistrationsService', () => {
    let service: RegistrationsService;
    let mockRegistrationRepo: any;
    let mockAgreementRepo: any;
    let mockPossessionRepo: any;
    let mockBookingRepo: any;
    let mockEventPublisher: any;
    let mockDataSource: any;

    let mockManagerFindOne: jest.Mock;
    let mockManagerSave: jest.Mock;
    let mockManagerSoftDelete: jest.Mock;

    beforeEach(async () => {
        mockRegistrationRepo = {
            findByBooking: jest.fn(),
            findById: jest.fn(),
            paginate: jest.fn(),
        };

        mockAgreementRepo = {
            findActiveAgreement: jest.fn(),
        };

        mockPossessionRepo = {
            findByBooking: jest.fn(),
        };

        mockBookingRepo = {
            findById: jest.fn(),
        };

        mockEventPublisher = {
            publish: jest.fn(),
        };

        mockManagerFindOne = jest.fn();
        mockManagerSave = jest.fn();
        mockManagerSoftDelete = jest.fn();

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
                    softDelete: mockManagerSoftDelete,
                },
            }),
        };

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                RegistrationsService,
                { provide: RegistrationRepository, useValue: mockRegistrationRepo },
                { provide: AgreementRepository, useValue: mockAgreementRepo },
                { provide: PossessionRepository, useValue: mockPossessionRepo },
                { provide: BookingRepository, useValue: mockBookingRepo },
                { provide: LegalTimelineEventRepository, useValue: {} },
                { provide: AuditEventRepository, useValue: { save: jest.fn() } },
                { provide: LegalEventPublisher, useValue: mockEventPublisher },
                { provide: DataSource, useValue: mockDataSource },
            ],
        }).compile();

        service = module.get<RegistrationsService>(RegistrationsService);
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('createRegistration', () => {
        it('✓ should create registration if booking and active agreement exist', async () => {
            mockBookingRepo.findById.mockResolvedValue({ id: 'b-1' } as Booking);
            mockAgreementRepo.findActiveAgreement.mockResolvedValue({ id: 'a-1' } as Agreement);
            mockRegistrationRepo.findByBooking.mockResolvedValue(null);
            mockManagerSave.mockImplementation((cls, val) => Promise.resolve(val));

            const result = await service.createRegistration({
                bookingId: 'b-1',
                customerId: 'c-1',
                scheduledDate: '2026-06-25T12:00:00Z',
            });

            expect(result.status).toBe(RegistrationStatus.NOT_STARTED);
            expect(mockManagerSave).toHaveBeenCalledWith(expect.any(Function), expect.objectContaining({ bookingId: 'b-1' }));
        });

        it('✓ should throw BadRequestException if no active approved agreement exists', async () => {
            mockBookingRepo.findById.mockResolvedValue({ id: 'b-1' } as Booking);
            mockAgreementRepo.findActiveAgreement.mockResolvedValue(null);

            await expect(service.createRegistration({
                bookingId: 'b-1',
                customerId: 'c-1',
            })).rejects.toThrow(BadRequestException);
        });
    });

    describe('transitionStatus', () => {
        it('✓ should complete registration and publish event if registration number is present', async () => {
            const reg = {
                id: 'r-1',
                bookingId: 'b-1',
                customerId: 'c-1',
                status: RegistrationStatus.SCHEDULED,
                registrationNumber: 'REG-12345',
            } as Registration;

            mockManagerFindOne.mockResolvedValue(reg);
            mockAgreementRepo.findActiveAgreement.mockResolvedValue({ id: 'a-1' } as Agreement);
            mockManagerSave.mockImplementation((cls, val) => Promise.resolve(val));

            const result = await service.transitionStatus('r-1', RegistrationStatus.COMPLETED);

            expect(result.status).toBe(RegistrationStatus.COMPLETED);
            expect(mockEventPublisher.publish).toHaveBeenCalledWith(expect.objectContaining({
                eventName: 'RegistrationCompletedEvent',
            }));
        });

        it('✓ should reject transition to COMPLETED if registrationNumber is not set', async () => {
            const reg = {
                id: 'r-1',
                bookingId: 'b-1',
                status: RegistrationStatus.SCHEDULED,
                registrationNumber: null,
            } as Registration;

            mockManagerFindOne.mockResolvedValue(reg);
            mockAgreementRepo.findActiveAgreement.mockResolvedValue({ id: 'a-1' } as Agreement);

            await expect(service.transitionStatus('r-1', RegistrationStatus.COMPLETED))
                .rejects.toThrow(BadRequestException);
        });
    });

    describe('deleteRegistration', () => {
        it('✓ should soft delete registration if no possession exists', async () => {
            const reg = { id: 'r-1', bookingId: 'b-1' } as Registration;
            mockManagerFindOne.mockResolvedValue(reg);
            mockPossessionRepo.findByBooking.mockResolvedValue(null);

            await service.deleteRegistration('r-1');

            expect(mockManagerSoftDelete).toHaveBeenCalledWith(expect.any(Function), 'r-1');
        });

        it('✓ should throw ConflictException if possession exists', async () => {
            const reg = { id: 'r-1', bookingId: 'b-1' } as Registration;
            mockManagerFindOne.mockResolvedValue(reg);
            mockPossessionRepo.findByBooking.mockResolvedValue({ id: 'p-1' } as Possession);

            await expect(service.deleteRegistration('r-1')).rejects.toThrow(ConflictException);
        });
    });
});
