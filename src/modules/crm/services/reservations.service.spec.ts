import { Test, TestingModule } from '@nestjs/testing';
import { ReservationsService } from './reservations.service';
import { ReservationRepository } from '../repositories/reservation.repository';
import { UnitRepository } from '../repositories/unit.repository';
import { AuditEventRepository } from '../../../core/auth/repositories/audit-event.repository';
import { DataSource } from 'typeorm';
import { UnitReservation } from '../entities/unit-reservation.entity';
import { Unit } from '../entities/unit.entity';
import { UnitStatus } from '../enums/unit-status.enum';
import { ReservationStatus } from '../enums/reservation-status.enum';
import { BadRequestException } from '@nestjs/common';

describe('ReservationsService', () => {
    let service: ReservationsService;
    let mockReservationRepo: any;
    let mockUnitRepo: any;
    let mockAuditEventRepo: any;
    let mockDataSource: any;

    let mockManagerFindOne: jest.Mock;
    let mockManagerSave: jest.Mock;
    let mockManagerCreateQueryBuilder: jest.Mock;
    let mockManagerGetOne: jest.Mock;
    let mockManagerQuery: jest.Mock;

    beforeEach(async () => {
        mockReservationRepo = {
            getQueryBuilder: jest.fn().mockReturnValue({
                connection: {
                    query: jest.fn().mockResolvedValue([{ val: '1' }]),
                },
            }),
            findById: jest.fn(),
            paginate: jest.fn(),
        };

        mockUnitRepo = {
            findById: jest.fn(),
        };

        mockAuditEventRepo = {
            save: jest.fn(),
        };

        mockManagerFindOne = jest.fn();
        mockManagerSave = jest.fn();
        mockManagerGetOne = jest.fn();
        mockManagerQuery = jest.fn();
        mockManagerCreateQueryBuilder = jest.fn().mockReturnValue({
            setLock: jest.fn().mockReturnThis(),
            where: jest.fn().mockReturnThis(),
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
                    query: mockManagerQuery,
                },
            }),
        };

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                ReservationsService,
                { provide: ReservationRepository, useValue: mockReservationRepo },
                { provide: UnitRepository, useValue: mockUnitRepo },
                { provide: AuditEventRepository, useValue: mockAuditEventRepo },
                { provide: DataSource, useValue: mockDataSource },
            ],
        }).compile();

        service = module.get<ReservationsService>(ReservationsService);
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('createReservation', () => {
        it('✓ should create reservation, set unit to RESERVED, and write audit event', async () => {
            const unit = { id: 'u-1', status: UnitStatus.AVAILABLE } as Unit;
            mockManagerGetOne.mockResolvedValue(unit);
            mockManagerFindOne.mockResolvedValue(null);
            mockManagerQuery.mockResolvedValue([{ val: '5' }]);
            mockManagerSave.mockImplementation((entityClass, data) => Promise.resolve(data));

            const result = await service.createReservation({
                unitId: 'u-1',
                leadId: 'lead-1',
                reservationExpiryAt: new Date(Date.now() + 86400000).toISOString(),
            }, 'user-1');

            expect(result.reservationNumber).toContain('RES-');
            expect(unit.status).toBe(UnitStatus.RESERVED);
            expect(mockManagerSave).toHaveBeenCalledWith(
                expect.any(Function),
                expect.objectContaining({ status: ReservationStatus.ACTIVE })
            );
        });

        it('✓ should throw BadRequestException if unit is already RESERVED', async () => {
            const unit = { id: 'u-1', status: UnitStatus.RESERVED } as Unit;
            mockManagerGetOne.mockResolvedValue(unit);

            await expect(service.createReservation({
                unitId: 'u-1',
                leadId: 'lead-1',
                reservationExpiryAt: new Date().toISOString(),
            }, 'user-1')).rejects.toThrow(BadRequestException);
        });
    });

    describe('cancelReservation', () => {
        it('✓ should cancel active reservation and make unit AVAILABLE', async () => {
            const res = { id: 'r-1', unitId: 'u-1', status: ReservationStatus.ACTIVE } as UnitReservation;
            const unit = { id: 'u-1', status: UnitStatus.RESERVED } as Unit;

            mockManagerFindOne.mockImplementation((entityClass, options) => {
                if (options?.where?.id === 'r-1' || entityClass === UnitReservation) {
                    return Promise.resolve(res);
                }
                if (options?.where?.id === 'u-1' || entityClass === Unit) {
                    return Promise.resolve(unit);
                }
                return Promise.resolve(null);
            });

            mockManagerSave.mockImplementation((entityClass, data) => Promise.resolve(data));

            const result = await service.cancelReservation('r-1', 'user-1');

            expect(result.status).toBe(ReservationStatus.CANCELLED);
            expect(unit.status).toBe(UnitStatus.AVAILABLE);
        });
    });
});
