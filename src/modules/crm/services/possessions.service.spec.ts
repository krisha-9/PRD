import { Test, TestingModule } from '@nestjs/testing';
import { PossessionsService } from './possessions.service';
import { PossessionRepository } from '../repositories/possession.repository';
import { BookingRepository } from '../repositories/booking.repository';
import { UnitRepository } from '../repositories/unit.repository';
import { ReservationRepository } from '../repositories/reservation.repository';
import { RegistrationRepository } from '../repositories/registration.repository';
import { CustomerLedgersService } from '../../finance/services/customer-ledgers.service';
import { CustomerDocumentRepository } from '../repositories/customer-document.repository';
import { HandoverChecklistRepository } from '../repositories/handover-checklist.repository';
import { PropertyOwnerRepository } from '../repositories/property-owner.repository';
import { LegalTimelineEventRepository } from '../repositories/legal-timeline-event.repository';
import { AuditEventRepository } from '../../../core/auth/repositories/audit-event.repository';
import { ConfigService } from '@nestjs/config';
import { LegalEventPublisher } from './legal-event.publisher';
import { DataSource } from 'typeorm';
import { Possession } from '../entities/possession.entity';
import { PossessionStatus } from '../enums/possession-status.enum';
import { Booking } from '../entities/booking.entity';
import { BookingStatus } from '../enums/booking-status.enum';
import { Unit } from '../entities/unit.entity';
import { UnitStatus } from '../enums/unit-status.enum';
import { UnitReservation } from '../entities/unit-reservation.entity';
import { ReservationStatus } from '../enums/reservation-status.enum';
import { Registration } from '../entities/registration.entity';
import { RegistrationStatus } from '../enums/registration-status.enum';
import { CustomerDocument } from '../entities/customer-document.entity';
import { DocumentStatus } from '../enums/document-status.enum';
import { DocumentType } from '../enums/document-type.enum';
import { HandoverChecklist } from '../entities/handover-checklist.entity';
import { PropertyOwner } from '../entities/property-owner.entity';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';

describe('PossessionsService', () => {
    let service: PossessionsService;
    let mockPossessionRepo: any;
    let mockBookingRepo: any;
    let mockUnitRepo: any;
    let mockReservationRepo: any;
    let mockRegistrationRepo: any;
    let mockLedgersService: any;
    let mockDocumentRepo: any;
    let mockChecklistRepo: any;
    let mockOwnerRepo: any;
    let mockEventPublisher: any;
    let mockConfigService: any;
    let mockDataSource: any;

    let mockManagerFindOne: jest.Mock;
    let mockManagerSave: jest.Mock;
    let mockManagerSoftDelete: jest.Mock;

    beforeEach(async () => {
        mockPossessionRepo = {
            findByBooking: jest.fn(),
            findById: jest.fn(),
            paginate: jest.fn(),
        };

        mockBookingRepo = {
            findById: jest.fn(),
        };

        mockUnitRepo = {
            findById: jest.fn(),
        };

        mockReservationRepo = {
            findByConvertedBooking: jest.fn(),
        };

        mockRegistrationRepo = {
            findByBooking: jest.fn(),
        };

        mockLedgersService = {
            getLedgerByBooking: jest.fn(),
        };

        mockDocumentRepo = {
            search: jest.fn(),
        };

        mockChecklistRepo = {
            findByPossession: jest.fn(),
        };

        mockOwnerRepo = {
            findByBooking: jest.fn(),
            findByUnit: jest.fn(),
        };

        mockEventPublisher = {
            publish: jest.fn(),
        };

        mockConfigService = {
            get: jest.fn().mockReturnValue('AADHAR,PAN,BOOKING_FORM,AGREEMENT_TO_SELL'),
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
                PossessionsService,
                { provide: PossessionRepository, useValue: mockPossessionRepo },
                { provide: BookingRepository, useValue: mockBookingRepo },
                { provide: UnitRepository, useValue: mockUnitRepo },
                { provide: ReservationRepository, useValue: mockReservationRepo },
                { provide: RegistrationRepository, useValue: mockRegistrationRepo },
                { provide: CustomerLedgersService, useValue: mockLedgersService },
                { provide: CustomerDocumentRepository, useValue: mockDocumentRepo },
                { provide: HandoverChecklistRepository, useValue: mockChecklistRepo },
                { provide: PropertyOwnerRepository, useValue: mockOwnerRepo },
                { provide: LegalTimelineEventRepository, useValue: {} },
                { provide: AuditEventRepository, useValue: { save: jest.fn() } },
                { provide: ConfigService, useValue: mockConfigService },
                { provide: LegalEventPublisher, useValue: mockEventPublisher },
                { provide: DataSource, useValue: mockDataSource },
            ],
        }).compile();

        service = module.get<PossessionsService>(PossessionsService);
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('createPossession', () => {
        it('✓ should create possession record in NOT_READY status', async () => {
            mockBookingRepo.findById.mockResolvedValue({ id: 'b-1' } as Booking);
            mockPossessionRepo.findByBooking.mockResolvedValue(null);
            mockManagerSave.mockImplementation((cls, val) => Promise.resolve(val));

            const result = await service.createPossession({
                bookingId: 'b-1',
                customerId: 'c-1',
                scheduledDate: '2026-06-25T12:00:00Z',
            });

            expect(result.status).toBe(PossessionStatus.NOT_READY);
        });
    });

    describe('transitionStatus to COMPLETED', () => {
        let possession: Possession;
        let booking: Booking;
        let unit: Unit;
        let reservation: UnitReservation;
        let registration: Registration;
        let ledger: any;
        let documents: CustomerDocument[];
        let checklist: HandoverChecklist[];

        beforeEach(() => {
            possession = {
                id: 'p-1',
                bookingId: 'b-1',
                customerId: 'c-1',
                status: PossessionStatus.SCHEDULED,
            } as Possession;

            booking = {
                id: 'b-1',
                bookingStatus: BookingStatus.BOOKED,
                unitId: 'u-1',
                projectId: 'proj-1',
            } as Booking;

            unit = {
                id: 'u-1',
                status: UnitStatus.BOOKED,
            } as Unit;

            reservation = {
                id: 'res-1',
                status: ReservationStatus.CONVERTED_TO_BOOKING,
            } as UnitReservation;

            registration = {
                id: 'reg-1',
                status: RegistrationStatus.COMPLETED,
            } as Registration;

            ledger = {
                id: 'l-1',
                pendingAmount: 0,
            };

            documents = [
                { documentType: DocumentType.AADHAR, status: DocumentStatus.VERIFIED },
                { documentType: DocumentType.PAN, status: DocumentStatus.VERIFIED },
                { documentType: DocumentType.BOOKING_FORM, status: DocumentStatus.VERIFIED },
                { documentType: DocumentType.AGREEMENT_TO_SELL, status: DocumentStatus.VERIFIED },
            ] as CustomerDocument[];

            checklist = [
                { id: 'ch-1', completed: true },
                { id: 'ch-2', completed: true },
            ] as HandoverChecklist[];

            mockManagerFindOne.mockResolvedValue(possession);
            mockBookingRepo.findById.mockResolvedValue(booking);
            mockUnitRepo.findById.mockResolvedValue(unit);
            mockReservationRepo.findByConvertedBooking.mockResolvedValue(reservation);
            mockRegistrationRepo.findByBooking.mockResolvedValue(registration);
            mockLedgersService.getLedgerByBooking.mockResolvedValue(ledger);
            mockDocumentRepo.search.mockResolvedValue(documents);
            mockChecklistRepo.findByPossession.mockResolvedValue(checklist);
            mockOwnerRepo.findByBooking.mockResolvedValue(null);
            mockOwnerRepo.findByUnit.mockResolvedValue(null);
            mockManagerSave.mockImplementation((cls, val) => Promise.resolve(val));
        });

        it('✓ should complete possession and create PropertyOwner when all checks pass', async () => {
            const result = await service.transitionStatus('p-1', PossessionStatus.COMPLETED, 'admin-user');

            expect(result.status).toBe(PossessionStatus.COMPLETED);
            expect(result.keysDelivered).toBe(true);
            expect(mockManagerSave).toHaveBeenCalledWith(PropertyOwner, expect.objectContaining({
                customerId: 'c-1',
                bookingId: 'b-1',
                unitId: 'u-1',
            }));
            expect(mockEventPublisher.publish).toHaveBeenCalledWith(expect.objectContaining({
                eventName: 'PossessionCompletedEvent',
            }));
        });

        it('✓ should throw BadRequestException if unit status is not BOOKED', async () => {
            unit.status = UnitStatus.AVAILABLE;
            await expect(service.transitionStatus('p-1', PossessionStatus.COMPLETED, 'admin-user'))
                .rejects.toThrow(BadRequestException);
        });

        it('✓ should throw BadRequestException if outstanding balance is not zero', async () => {
            ledger.pendingAmount = 15000;
            await expect(service.transitionStatus('p-1', PossessionStatus.COMPLETED, 'admin-user'))
                .rejects.toThrow(BadRequestException);
        });

        it('✓ should throw BadRequestException if a mandatory document is missing/unverified', async () => {
            // Remove PAN document
            const filterDocs = documents.filter(d => d.documentType !== DocumentType.PAN);
            mockDocumentRepo.search.mockResolvedValue(filterDocs);

            await expect(service.transitionStatus('p-1', PossessionStatus.COMPLETED, 'admin-user'))
                .rejects.toThrow(BadRequestException);
        });

        it('✓ should throw BadRequestException if handover checklist has incomplete items', async () => {
            checklist[0].completed = false;
            await expect(service.transitionStatus('p-1', PossessionStatus.COMPLETED, 'admin-user'))
                .rejects.toThrow(BadRequestException);
        });
    });

    describe('deletePossession', () => {
        it('✓ should throw ConflictException if status is COMPLETED', async () => {
            const possession = { id: 'p-1', status: PossessionStatus.COMPLETED } as Possession;
            mockManagerFindOne.mockResolvedValue(possession);

            await expect(service.deletePossession('p-1')).rejects.toThrow(ConflictException);
        });
    });
});
