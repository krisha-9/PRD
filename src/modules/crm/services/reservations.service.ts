import { Injectable, NotFoundException, BadRequestException, OnModuleInit } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { ReservationRepository } from '../repositories/reservation.repository';
import { UnitRepository } from '../repositories/unit.repository';
import { UnitReservation } from '../entities/unit-reservation.entity';
import { Unit } from '../entities/unit.entity';
import { UnitStatus } from '../enums/unit-status.enum';
import { ReservationStatus } from '../enums/reservation-status.enum';
import { CreateReservationDto } from '../dto/create-reservation.dto';
import { ReservationSearchDto } from '../dto/reservation-search.dto';
import { AuditEventRepository } from '../../../core/auth/repositories/audit-event.repository';
import { AuditEventType } from '../../../core/auth/enums/audit-event-type.enum';

@Injectable()
export class ReservationsService implements OnModuleInit {
    constructor(
        private readonly reservationRepo: ReservationRepository,
        private readonly unitRepo: UnitRepository,
        private readonly auditEventRepo: AuditEventRepository,
        private readonly dataSource: DataSource,
    ) {}

    async onModuleInit() {
        try {
            await this.reservationRepo.getQueryBuilder('reservation').connection.query(
                `CREATE SEQUENCE IF NOT EXISTS unit_reservation_number_seq START WITH 1 INCREMENT BY 1;`
            );
        } catch (err) {
            // Suppress error
        }
    }

    private async generateReservationNumber(manager?: EntityManager): Promise<string> {
        const query = `SELECT nextval('unit_reservation_number_seq') as val;`;
        const result = manager
            ? await manager.query(query)
            : await this.reservationRepo.getQueryBuilder('reservation').connection.query(query);
        const nextVal = parseInt(result[0].val, 10);
        const year = new Date().getFullYear();
        return `RES-${year}-${nextVal.toString().padStart(6, '0')}`;
    }

    async createReservation(dto: CreateReservationDto, userId?: string): Promise<UnitReservation> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();

        try {
            const manager = queryRunner.manager;
            const correlationId = uuidv4();

            // Lock unit record to avoid race conditions
            const unit = await manager
                .createQueryBuilder(Unit, 'unit')
                .setLock('pessimistic_write')
                .where('unit.id = :id', { id: dto.unitId })
                .getOne();

            if (!unit) {
                throw new NotFoundException(`Unit with ID ${dto.unitId} not found`);
            }

            if (unit.status !== UnitStatus.AVAILABLE) {
                throw new BadRequestException(`Unit with ID ${dto.unitId} is not AVAILABLE (current status: ${unit.status})`);
            }

            // Check if there is an active reservation for this unit
            const activeReservation = await manager.findOne(UnitReservation, {
                where: { unitId: dto.unitId, status: ReservationStatus.ACTIVE },
            });
            if (activeReservation) {
                throw new BadRequestException(`Unit already has an active reservation`);
            }

            const reservationNumber = await this.generateReservationNumber(manager);

            const reservation = new UnitReservation();
            reservation.unitId = dto.unitId;
            reservation.leadId = dto.leadId;
            reservation.reservationNumber = reservationNumber;
            reservation.status = ReservationStatus.ACTIVE;
            reservation.reservedBy = userId;
            reservation.reservationDate = new Date();
            reservation.reservationExpiryAt = new Date(dto.reservationExpiryAt);

            const savedRes = await manager.save(UnitReservation, reservation);

            // Set unit to RESERVED
            unit.status = UnitStatus.RESERVED;
            await manager.save(Unit, unit);

            await this.logEvent(
                userId,
                'RESERVATION_CREATED',
                savedRes.id,
                null,
                savedRes,
                correlationId,
                manager
            );

            await queryRunner.commitTransaction();
            return savedRes;
        } catch (err) {
            await queryRunner.rollbackTransaction();
            throw err;
        } finally {
            await queryRunner.release();
        }
    }

    async confirmReservation(id: string, userId?: string, manager?: EntityManager): Promise<UnitReservation> {
        const runInTransaction = async (mgr: EntityManager) => {
            const reservation = await mgr.findOne(UnitReservation, { where: { id } });
            if (!reservation) {
                throw new NotFoundException(`Reservation with ID ${id} not found`);
            }
            if (reservation.status !== ReservationStatus.ACTIVE) {
                throw new BadRequestException(`Only ACTIVE reservations can be confirmed`);
            }

            const beforeState = { ...reservation };
            reservation.status = ReservationStatus.CONFIRMED;
            reservation.confirmedAt = new Date();
            const saved = await mgr.save(UnitReservation, reservation);

            await this.logEvent(
                userId,
                'RESERVATION_CONFIRMED',
                id,
                beforeState,
                saved,
                uuidv4(),
                mgr
            );
            return saved;
        };

        if (manager) {
            return runInTransaction(manager);
        } else {
            const queryRunner = this.dataSource.createQueryRunner();
            await queryRunner.connect();
            await queryRunner.startTransaction();
            try {
                const result = await runInTransaction(queryRunner.manager);
                await queryRunner.commitTransaction();
                return result;
            } catch (err) {
                await queryRunner.rollbackTransaction();
                throw err;
            } finally {
                await queryRunner.release();
            }
        }
    }

    async cancelReservation(id: string, userId?: string): Promise<UnitReservation> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();

        try {
            const manager = queryRunner.manager;
            const correlationId = uuidv4();

            const reservation = await manager.findOne(UnitReservation, { where: { id } });
            if (!reservation) {
                throw new NotFoundException(`Reservation with ID ${id} not found`);
            }
            if (reservation.status !== ReservationStatus.ACTIVE) {
                throw new BadRequestException(`Only ACTIVE reservations can be cancelled`);
            }

            const beforeState = { ...reservation };
            reservation.status = ReservationStatus.CANCELLED;
            reservation.cancelledAt = new Date();
            const savedRes = await manager.save(UnitReservation, reservation);

            // Release unit status
            const unit = await manager.findOne(Unit, { where: { id: reservation.unitId } });
            if (unit) {
                unit.status = UnitStatus.AVAILABLE;
                await manager.save(Unit, unit);
            }

            await this.logEvent(
                userId,
                'RESERVATION_CANCELLED',
                id,
                beforeState,
                savedRes,
                correlationId,
                manager
            );

            await queryRunner.commitTransaction();
            return savedRes;
        } catch (err) {
            await queryRunner.rollbackTransaction();
            throw err;
        } finally {
            await queryRunner.release();
        }
    }

    async expireReservation(id: string, userId?: string, manager?: EntityManager): Promise<UnitReservation> {
        const runInTransaction = async (mgr: EntityManager) => {
            const reservation = await mgr.findOne(UnitReservation, { where: { id } });
            if (!reservation) {
                throw new NotFoundException(`Reservation with ID ${id} not found`);
            }
            if (reservation.status !== ReservationStatus.ACTIVE) {
                throw new BadRequestException(`Only ACTIVE reservations can be expired`);
            }

            const beforeState = { ...reservation };
            reservation.status = ReservationStatus.EXPIRED;
            const saved = await mgr.save(UnitReservation, reservation);

            // Change unit status back to AVAILABLE
            const unit = await mgr.findOne(Unit, { where: { id: reservation.unitId } });
            if (unit) {
                unit.status = UnitStatus.AVAILABLE;
                await mgr.save(Unit, unit);
            }

            await this.logEvent(
                userId,
                'RESERVATION_EXPIRED',
                id,
                beforeState,
                saved,
                uuidv4(),
                mgr
            );
            return saved;
        };

        if (manager) {
            return runInTransaction(manager);
        } else {
            const queryRunner = this.dataSource.createQueryRunner();
            await queryRunner.connect();
            await queryRunner.startTransaction();
            try {
                const result = await runInTransaction(queryRunner.manager);
                await queryRunner.commitTransaction();
                return result;
            } catch (err) {
                await queryRunner.rollbackTransaction();
                throw err;
            } finally {
                await queryRunner.release();
            }
        }
    }

    async convertToBooking(
        id: string,
        bookingId: string,
        userId?: string,
        manager?: EntityManager,
    ): Promise<UnitReservation> {
        const runInTransaction = async (mgr: EntityManager) => {
            const reservation = await mgr.findOne(UnitReservation, { where: { id } });
            if (!reservation) {
                throw new NotFoundException(`Reservation with ID ${id} not found`);
            }
            if (
                reservation.status !== ReservationStatus.ACTIVE &&
                reservation.status !== ReservationStatus.CONFIRMED
            ) {
                throw new BadRequestException(`Reservation cannot be converted to booking in status ${reservation.status}`);
            }

            const beforeState = { ...reservation };
            reservation.status = ReservationStatus.CONVERTED_TO_BOOKING;
            reservation.convertedBookingId = bookingId;
            const saved = await mgr.save(UnitReservation, reservation);

            // Change unit status to BOOKED
            const unit = await mgr.findOne(Unit, { where: { id: reservation.unitId } });
            if (unit) {
                unit.status = UnitStatus.BOOKED;
                await mgr.save(Unit, unit);
            }

            await this.logEvent(
                userId,
                'RESERVATION_CONVERTED',
                id,
                beforeState,
                saved,
                uuidv4(),
                mgr
            );
            return saved;
        };

        if (manager) {
            return runInTransaction(manager);
        } else {
            const queryRunner = this.dataSource.createQueryRunner();
            await queryRunner.connect();
            await queryRunner.startTransaction();
            try {
                const result = await runInTransaction(queryRunner.manager);
                await queryRunner.commitTransaction();
                return result;
            } catch (err) {
                await queryRunner.rollbackTransaction();
                throw err;
            } finally {
                await queryRunner.release();
            }
        }
    }

    async getReservation(id: string): Promise<UnitReservation> {
        const res = await this.reservationRepo.findById(id);
        if (!res) {
            throw new NotFoundException(`Reservation with ID ${id} not found`);
        }
        return res;
    }

    async searchReservations(filters: ReservationSearchDto): Promise<{ items: UnitReservation[]; total: number }> {
        return this.reservationRepo.paginate(filters);
    }

    private async logEvent(
        userId: string | undefined,
        action: string,
        entityId: string,
        beforeState: any,
        afterState: any,
        correlationId: string,
        manager?: EntityManager
    ) {
        try {
            const event = {
                eventType: AuditEventType.CRM_EVENT,
                module: 'CRM',
                action,
                entityType: 'UnitReservation',
                entityId,
                userId,
                correlationId,
                metadata: {
                    beforeState,
                    afterState,
                    timestamp: new Date().toISOString(),
                },
            };

            if (manager) {
                await manager.save('AuditEvent', event);
            } else {
                await this.auditEventRepo.save(event as any);
            }
        } catch (err) {
            // Suppress error
        }
    }
}
