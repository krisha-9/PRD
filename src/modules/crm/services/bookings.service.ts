import { Injectable, NotFoundException, BadRequestException, OnModuleInit } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { BookingRepository } from '../repositories/booking.repository';
import { LeadRepository } from '../repositories/lead.repository';
import { NegotiationRepository } from '../repositories/negotiation.repository';
import { CustomersService } from './customers.service';
import { AuditEventRepository } from '../../../core/auth/repositories/audit-event.repository';
import { AuditEvent } from '../../../core/auth/entities/audit-event.entity';
import { AuditEventType } from '../../../core/auth/enums/audit-event-type.enum';
import { CreateBookingDto } from '../dto/create-booking.dto';
import { UpdateBookingDto } from '../dto/update-booking.dto';
import { BookingSearchDto } from '../dto/booking-search.dto';
import { Booking } from '../entities/booking.entity';
import { BookingStatus } from '../enums/booking-status.enum';
import { LeadStatus } from '../enums/lead-status.enum';
import { ConversionStatus } from '../enums/conversion-status.enum';
import { Lead } from '../entities/lead.entity';
import { Unit } from '../entities/unit.entity';
import { UnitReservation } from '../entities/unit-reservation.entity';
import { UnitStatus } from '../enums/unit-status.enum';
import { ReservationStatus } from '../enums/reservation-status.enum';

@Injectable()
export class BookingsService implements OnModuleInit {
    constructor(
        private readonly bookingRepo: BookingRepository,
        private readonly leadRepo: LeadRepository,
        private readonly negotiationRepo: NegotiationRepository,
        private readonly customersService: CustomersService,
        private readonly auditEventRepo: AuditEventRepository,
        private readonly dataSource: DataSource,
    ) {}

    async onModuleInit() {
        try {
            await this.bookingRepo.getQueryBuilder('booking').connection.query(
                `CREATE SEQUENCE IF NOT EXISTS booking_number_seq START WITH 1 INCREMENT BY 1;`
            );
        } catch (err) {
            // Ignore if sequence already exists or query fails
        }
    }

    private async generateBookingNumber(): Promise<string> {
        const result = await this.bookingRepo.getQueryBuilder('booking').connection.query(
            `SELECT nextval('booking_number_seq') as val;`
        );
        const nextVal = parseInt(result[0].val, 10);
        const year = new Date().getFullYear();
        return `BK-${year}-${nextVal.toString().padStart(6, '0')}`;
    }

    async createBooking(dto: CreateBookingDto, createdByUserId?: string): Promise<Booking> {
        const lead = await this.leadRepo.findById(dto.leadId);
        if (!lead) {
            throw new NotFoundException(`Lead with ID ${dto.leadId} not found`);
        }

        if (dto.negotiationId) {
            const negotiation = await this.negotiationRepo.findById(dto.negotiationId);
            if (!negotiation) {
                throw new NotFoundException(`Negotiation with ID ${dto.negotiationId} not found`);
            }
        }

        const booking = new Booking();
        booking.leadId = dto.leadId;
        booking.negotiationId = dto.negotiationId;
        booking.projectId = dto.projectId;
        booking.unitId = dto.unitId;
        booking.tokenAmount = dto.tokenAmount;
        booking.bookingNumber = await this.generateBookingNumber();
        booking.bookingStatus = BookingStatus.PENDING;
        booking.bookingDate = new Date();
        booking.remarks = dto.remarks;
        booking.createdBy = createdByUserId;

        const saved = await this.bookingRepo.save(booking);

        // Update Lead Conversion Status to BOOKING_IN_PROGRESS
        lead.conversionStatus = ConversionStatus.BOOKING_IN_PROGRESS;
        lead.updatedBy = createdByUserId;
        await this.leadRepo.save(lead);

        await this.logCrmEvent(
            createdByUserId,
            'BOOKING_CREATED',
            saved.id,
            saved.leadId,
            null,
            BookingStatus.PENDING
        );

        return saved;
    }

    async updateBooking(id: string, dto: UpdateBookingDto, updatedByUserId?: string): Promise<Booking> {
        const booking = await this.bookingRepo.findById(id);
        if (!booking) {
            throw new NotFoundException(`Booking with ID ${id} not found`);
        }

        if (
            booking.bookingStatus === BookingStatus.BOOKED ||
            booking.bookingStatus === BookingStatus.CANCELLED ||
            booking.bookingStatus === BookingStatus.REFUNDED
        ) {
            throw new BadRequestException(`Cannot update booking in terminal state (${booking.bookingStatus})`);
        }

        if (dto.leadId !== undefined) {
            const lead = await this.leadRepo.findById(dto.leadId);
            if (!lead) {
                throw new NotFoundException(`Lead with ID ${dto.leadId} not found`);
            }
            booking.leadId = dto.leadId;
        }

        if (dto.negotiationId !== undefined) {
            if (dto.negotiationId) {
                const negotiation = await this.negotiationRepo.findById(dto.negotiationId);
                if (!negotiation) {
                    throw new NotFoundException(`Negotiation with ID ${dto.negotiationId} not found`);
                }
            }
            booking.negotiationId = dto.negotiationId;
        }

        if (dto.projectId !== undefined) booking.projectId = dto.projectId;
        if (dto.unitId !== undefined) booking.unitId = dto.unitId;
        if (dto.tokenAmount !== undefined) booking.tokenAmount = dto.tokenAmount;
        if (dto.remarks !== undefined) booking.remarks = dto.remarks;

        booking.updatedBy = updatedByUserId;
        const saved = await this.bookingRepo.save(booking);

        await this.logCrmEvent(
            updatedByUserId,
            'BOOKING_UPDATED',
            saved.id,
            saved.leadId,
            booking.bookingStatus,
            booking.bookingStatus,
            { updatedFields: Object.keys(dto) }
        );

        return saved;
    }

    async confirmBooking(id: string, updatedByUserId?: string): Promise<Booking> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();

        try {
            const manager = queryRunner.manager;
            const correlationId = uuidv4();

            const booking = await manager.findOne(Booking, { where: { id } });
            if (!booking) {
                throw new NotFoundException(`Booking with ID ${id} not found`);
            }

            if (
                booking.bookingStatus !== BookingStatus.PENDING &&
                booking.bookingStatus !== BookingStatus.TOKEN_RECEIVED
            ) {
                throw new BadRequestException(`Only PENDING or TOKEN_RECEIVED bookings can be confirmed`);
            }

            // Verify unit availability prior to confirmation (with locking)
            if (booking.unitId) {
                await this.verifyUnitAvailability(booking.unitId, id, manager);
            }

            const oldStatus = booking.bookingStatus;
            booking.bookingStatus = BookingStatus.BOOKED;
            booking.updatedBy = updatedByUserId;
            const savedBooking = await manager.save(booking);

            // Update unit status and convert reservation if exists
            if (savedBooking.unitId) {
                const unit = await manager.findOne(Unit, { where: { id: savedBooking.unitId } });
                if (unit) {
                    const oldUnitStatus = unit.status;
                    unit.status = UnitStatus.BOOKED;
                    await manager.save(Unit, unit);

                    await manager.save(AuditEvent, {
                        eventType: AuditEventType.CRM_EVENT,
                        module: 'CRM',
                        action: 'UNIT_STATUS_CHANGED',
                        entityType: 'Unit',
                        entityId: unit.id,
                        userId: updatedByUserId,
                        correlationId,
                        metadata: {
                            beforeState: { status: oldUnitStatus },
                            afterState: { status: UnitStatus.BOOKED },
                            timestamp: new Date().toISOString(),
                        },
                    } as any);
                }

                const reservation = await manager.findOne(UnitReservation, {
                    where: {
                        unitId: savedBooking.unitId,
                        leadId: savedBooking.leadId,
                        status: ReservationStatus.ACTIVE,
                    },
                });
                if (reservation) {
                    const beforeResState = { ...reservation };
                    reservation.status = ReservationStatus.CONVERTED_TO_BOOKING;
                    reservation.convertedBookingId = savedBooking.id;
                    await manager.save(UnitReservation, reservation);

                    await manager.save(AuditEvent, {
                        eventType: AuditEventType.CRM_EVENT,
                        module: 'CRM',
                        action: 'RESERVATION_CONVERTED',
                        entityType: 'UnitReservation',
                        entityId: reservation.id,
                        userId: updatedByUserId,
                        correlationId,
                        metadata: {
                            beforeState: beforeResState,
                            afterState: {
                                status: ReservationStatus.CONVERTED_TO_BOOKING,
                                convertedBookingId: savedBooking.id,
                            },
                            timestamp: new Date().toISOString(),
                        },
                    } as any);
                }
            }

            // Auto convert lead to customer
            const customer = await this.customersService.createCustomer(
                savedBooking.leadId,
                savedBooking.id,
                updatedByUserId,
                manager,
                correlationId
            );

            // Update Lead lifecycle & conversion status
            const lead = await manager.findOne(Lead, { where: { id: savedBooking.leadId } });
            if (lead) {
                lead.status = LeadStatus.CUSTOMER_CONVERTED;
                lead.conversionStatus = ConversionStatus.CONVERTED;
                lead.convertedAt = new Date();
                lead.updatedBy = updatedByUserId;
                await manager.save(lead);
            }

            // Log BOOKING_CONFIRMED
            await this.logCrmEvent(
                updatedByUserId,
                'BOOKING_CONFIRMED',
                savedBooking.id,
                savedBooking.leadId,
                oldStatus,
                BookingStatus.BOOKED,
                { customerId: customer.id },
                manager,
                correlationId
            );

            // Log LEAD_CONVERTED
            await this.logCrmEvent(
                updatedByUserId,
                'LEAD_CONVERTED',
                savedBooking.id,
                savedBooking.leadId,
                oldStatus,
                BookingStatus.BOOKED,
                { customerId: customer.id },
                manager,
                correlationId
            );

            await queryRunner.commitTransaction();
            return savedBooking;
        } catch (err) {
            await queryRunner.rollbackTransaction();
            throw err;
        } finally {
            await queryRunner.release();
        }
    }

    async cancelBooking(id: string, updatedByUserId?: string): Promise<Booking> {
        const booking = await this.bookingRepo.findById(id);
        if (!booking) {
            throw new NotFoundException(`Booking with ID ${id} not found`);
        }

        if (
            booking.bookingStatus === BookingStatus.BOOKED ||
            booking.bookingStatus === BookingStatus.CANCELLED ||
            booking.bookingStatus === BookingStatus.REFUNDED
        ) {
            throw new BadRequestException(`Cannot cancel booking in terminal status (${booking.bookingStatus})`);
        }

        const oldStatus = booking.bookingStatus;
        booking.bookingStatus = BookingStatus.CANCELLED;
        booking.updatedBy = updatedByUserId;
        const saved = await this.bookingRepo.save(booking);

        // Update Lead conversion status to LOST
        const lead = await this.leadRepo.findById(saved.leadId);
        if (lead) {
            lead.status = LeadStatus.LOST;
            lead.conversionStatus = ConversionStatus.LOST;
            lead.updatedBy = updatedByUserId;
            await this.leadRepo.save(lead);
        }

        await this.logCrmEvent(
            updatedByUserId,
            'BOOKING_CANCELLED',
            saved.id,
            saved.leadId,
            oldStatus,
            BookingStatus.CANCELLED
        );

        return saved;
    }

    async refundBooking(id: string, updatedByUserId?: string): Promise<Booking> {
        const booking = await this.bookingRepo.findById(id);
        if (!booking) {
            throw new NotFoundException(`Booking with ID ${id} not found`);
        }

        if (
            booking.bookingStatus !== BookingStatus.BOOKED &&
            booking.bookingStatus !== BookingStatus.TOKEN_RECEIVED
        ) {
            throw new BadRequestException(`Only BOOKED or TOKEN_RECEIVED bookings can be refunded`);
        }

        const oldStatus = booking.bookingStatus;
        booking.bookingStatus = BookingStatus.REFUNDED;
        booking.updatedBy = updatedByUserId;
        const saved = await this.bookingRepo.save(booking);

        // Update Lead status to LOST
        const lead = await this.leadRepo.findById(saved.leadId);
        if (lead) {
            lead.status = LeadStatus.LOST;
            lead.conversionStatus = ConversionStatus.LOST;
            lead.updatedBy = updatedByUserId;
            await this.leadRepo.save(lead);
        }

        await this.logCrmEvent(
            updatedByUserId,
            'BOOKING_REFUNDED',
            saved.id,
            saved.leadId,
            oldStatus,
            BookingStatus.REFUNDED
        );

        return saved;
    }

    async verifyUnitAvailability(unitId: string, currentBookingId: string, manager?: EntityManager): Promise<void> {
        const qb = manager
            ? manager.createQueryBuilder(Booking, 'b').setLock('pessimistic_write')
            : this.bookingRepo.getQueryBuilder('b');

        const active = await qb
            .where('b.unitId = :unitId', { unitId })
            .andWhere('b.bookingStatus = :status', { status: BookingStatus.BOOKED })
            .andWhere('b.id != :id', { id: currentBookingId })
            .getOne();

        if (active) {
            throw new BadRequestException(`Unit with ID ${unitId} is already booked by booking ${active.bookingNumber}`);
        }
    }

    async getBooking(id: string): Promise<Booking> {
        const booking = await this.bookingRepo.findById(id);
        if (!booking) {
            throw new NotFoundException(`Booking with ID ${id} not found`);
        }
        return booking;
    }

    async searchBookings(filters: BookingSearchDto): Promise<{ items: Booking[]; total: number }> {
        return this.bookingRepo.paginate(filters);
    }

    private async logCrmEvent(
        userId: string | undefined,
        action: string,
        bookingId: string,
        leadId: string,
        oldStatus: BookingStatus | null,
        newStatus: BookingStatus,
        metadata: Record<string, any> = {},
        manager?: EntityManager,
        correlationId?: string
    ) {
        try {
            const auditEvent = {
                eventType: AuditEventType.CRM_EVENT,
                module: 'CRM',
                action,
                entityType: 'Booking',
                entityId: bookingId,
                metadata: {
                    bookingId,
                    leadId,
                    userId,
                    oldStatus,
                    newStatus,
                    ...metadata,
                    timestamp: new Date().toISOString(),
                },
                userId,
                correlationId,
            };
            if (manager) {
                await manager.save(AuditEvent, auditEvent);
            } else {
                await this.auditEventRepo.save(auditEvent as any);
            }
        } catch (err) {
            // Absorb errors silently
        }
    }
}
