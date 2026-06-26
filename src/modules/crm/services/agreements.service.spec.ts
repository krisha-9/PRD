import { Test, TestingModule } from '@nestjs/testing';
import { AgreementsService } from './agreements.service';
import { AgreementRepository } from '../repositories/agreement.repository';
import { RegistrationRepository } from '../repositories/registration.repository';
import { LegalTimelineEventRepository } from '../repositories/legal-timeline-event.repository';
import { BookingRepository } from '../repositories/booking.repository';
import { AuditEventRepository } from '../../../core/auth/repositories/audit-event.repository';
import { LegalEventPublisher } from './legal-event.publisher';
import { DataSource } from 'typeorm';
import { Agreement } from '../entities/agreement.entity';
import { AgreementStatus } from '../enums/agreement-status.enum';
import { Registration } from '../entities/registration.entity';
import { Booking } from '../entities/booking.entity';
import { NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';

describe('AgreementsService', () => {
    let service: AgreementsService;
    let mockAgreementRepo: any;
    let mockRegistrationRepo: any;
    let mockTimelineRepo: any;
    let mockBookingRepo: any;
    let mockAuditEventRepo: any;
    let mockEventPublisher: any;
    let mockDataSource: any;

    let mockManagerFindOne: jest.Mock;
    let mockManagerSave: jest.Mock;
    let mockManagerQuery: jest.Mock;
    let mockManagerSoftDelete: jest.Mock;

    beforeEach(async () => {
        mockAgreementRepo = {
            getQueryBuilder: jest.fn().mockReturnValue({
                connection: {
                    query: jest.fn().mockResolvedValue([{ val: '1' }]),
                },
            }),
            findById: jest.fn(),
            paginate: jest.fn(),
        };

        mockRegistrationRepo = {
            findByBooking: jest.fn(),
        };

        mockTimelineRepo = {};

        mockBookingRepo = {
            findById: jest.fn(),
        };

        mockAuditEventRepo = {
            save: jest.fn(),
        };

        mockEventPublisher = {
            publish: jest.fn(),
        };

        mockManagerFindOne = jest.fn();
        mockManagerSave = jest.fn();
        mockManagerQuery = jest.fn();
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
                    query: mockManagerQuery,
                },
            }),
        };

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                AgreementsService,
                { provide: AgreementRepository, useValue: mockAgreementRepo },
                { provide: RegistrationRepository, useValue: mockRegistrationRepo },
                { provide: LegalTimelineEventRepository, useValue: mockTimelineRepo },
                { provide: BookingRepository, useValue: mockBookingRepo },
                { provide: AuditEventRepository, useValue: mockAuditEventRepo },
                { provide: LegalEventPublisher, useValue: mockEventPublisher },
                { provide: DataSource, useValue: mockDataSource },
            ],
        }).compile();

        service = module.get<AgreementsService>(AgreementsService);
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('createAgreement', () => {
        it('✓ should create agreement in DRAFT status', async () => {
            mockBookingRepo.findById.mockResolvedValue({ id: 'b-1' } as Booking);
            mockManagerQuery.mockResolvedValue([{ val: '10' }]);
            mockManagerSave.mockImplementation((cls, val) => Promise.resolve(val));

            const result = await service.createAgreement({
                customerId: 'c-1',
                bookingId: 'b-1',
                agreementDate: '2026-06-25',
                agreementValue: 500000,
                remarks: 'Initial agreement draft',
            });

            expect(result.status).toBe(AgreementStatus.DRAFT);
            expect(result.agreementNumber).toContain('AGR-');
            expect(result.agreementVersion).toBe(1);
            expect(result.parentAgreementId).toBeNull();
        });

        it('✓ should throw NotFoundException if booking does not exist', async () => {
            mockBookingRepo.findById.mockResolvedValue(null);

            await expect(service.createAgreement({
                customerId: 'c-1',
                bookingId: 'b-1',
                agreementDate: '2026-06-25',
                agreementValue: 500000,
            })).rejects.toThrow(NotFoundException);
        });
    });

    describe('updateAgreement', () => {
        it('✓ should update DRAFT agreement in-place', async () => {
            const agreement = {
                id: 'a-1',
                status: AgreementStatus.DRAFT,
                agreementValue: 500000,
            } as Agreement;

            mockManagerFindOne.mockResolvedValue(agreement);
            mockManagerSave.mockImplementation((cls, val) => Promise.resolve(val));

            const result = await service.updateAgreement('a-1', {
                agreementValue: 550000,
            });

            expect(result.agreementValue).toBe(550000);
            expect(mockManagerSave).toHaveBeenCalledWith(expect.any(Function), agreement);
        });

        it('✓ should duplicate and archive APPROVED agreement into a new version', async () => {
            const agreement = {
                id: 'a-1',
                agreementNumber: 'AGR-2026-000001',
                status: AgreementStatus.APPROVED,
                agreementValue: 500000,
                agreementVersion: 1,
                parentAgreementId: null,
            } as Agreement;

            mockManagerFindOne.mockResolvedValue(agreement);
            mockManagerSave.mockImplementation((cls, val) => Promise.resolve(val));

            const result = await service.updateAgreement('a-1', {
                agreementValue: 600000,
            });

            // New version checks
            expect(result.agreementVersion).toBe(2);
            expect(result.parentAgreementId).toBe('a-1');
            expect(result.agreementNumber).toBe('AGR-2026-000001');
            expect(result.agreementValue).toBe(600000);
            expect(result.status).toBe(AgreementStatus.DRAFT);

            // Old version renamed check
            expect(agreement.status).toBe(AgreementStatus.ARCHIVED);
            expect(agreement.agreementNumber).toBe('AGR-2026-000001-V1');
        });
    });

    describe('transitionStatus', () => {
        it('✓ should transition DRAFT to UNDER_REVIEW', async () => {
            const agreement = {
                id: 'a-1',
                status: AgreementStatus.DRAFT,
            } as Agreement;

            mockManagerFindOne.mockResolvedValue(agreement);
            mockManagerSave.mockImplementation((cls, val) => Promise.resolve(val));

            const result = await service.transitionStatus('a-1', AgreementStatus.UNDER_REVIEW);

            expect(result.status).toBe(AgreementStatus.UNDER_REVIEW);
        });

        it('✓ should reject invalid transition (DRAFT -> APPROVED directly)', async () => {
            const agreement = {
                id: 'a-1',
                status: AgreementStatus.DRAFT,
            } as Agreement;

            mockManagerFindOne.mockResolvedValue(agreement);

            await expect(service.transitionStatus('a-1', AgreementStatus.APPROVED))
                .rejects.toThrow(BadRequestException);
        });

        it('✓ should publish Domain Event when transitioning to APPROVED', async () => {
            const agreement = {
                id: 'a-1',
                status: AgreementStatus.UNDER_REVIEW,
                customerId: 'c-1',
                bookingId: 'b-1',
                agreementNumber: 'AGR-1',
                agreementVersion: 1,
            } as Agreement;

            mockManagerFindOne.mockResolvedValue(agreement);
            mockManagerSave.mockImplementation((cls, val) => Promise.resolve(val));

            await service.transitionStatus('a-1', AgreementStatus.APPROVED);

            expect(mockEventPublisher.publish).toHaveBeenCalledWith(expect.objectContaining({
                eventName: 'AgreementApprovedEvent',
                entityId: 'a-1',
            }));
        });
    });

    describe('deleteAgreement', () => {
        it('✓ should soft delete agreement if no registration exists', async () => {
            const agreement = { id: 'a-1', bookingId: 'b-1' } as Agreement;
            mockManagerFindOne.mockResolvedValue(agreement);
            mockRegistrationRepo.findByBooking.mockResolvedValue(null);

            await service.deleteAgreement('a-1');

            expect(mockManagerSoftDelete).toHaveBeenCalledWith(expect.any(Function), 'a-1');
        });

        it('✓ should throw ConflictException on delete if registration exists', async () => {
            const agreement = { id: 'a-1', bookingId: 'b-1' } as Agreement;
            mockManagerFindOne.mockResolvedValue(agreement);
            mockRegistrationRepo.findByBooking.mockResolvedValue({ id: 'r-1' } as Registration);

            await expect(service.deleteAgreement('a-1')).rejects.toThrow(ConflictException);
        });
    });
});
