import { Injectable, NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { v4 as uuidv4 } from 'uuid';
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
import { AuditEvent } from '../../../core/auth/entities/audit-event.entity';
import { AuditEventType } from '../../../core/auth/enums/audit-event-type.enum';
import { CreatePossessionDto } from '../dto/create-possession.dto';
import { UpdatePossessionDto } from '../dto/update-possession.dto';
import { PossessionSearchDto } from '../dto/possession-search.dto';
import { Possession } from '../entities/possession.entity';
import { PossessionStatus } from '../enums/possession-status.enum';
import { BookingStatus } from '../enums/booking-status.enum';
import { UnitStatus } from '../enums/unit-status.enum';
import { ReservationStatus } from '../enums/reservation-status.enum';
import { RegistrationStatus } from '../enums/registration-status.enum';
import { DocumentStatus } from '../enums/document-status.enum';
import { DocumentType } from '../enums/document-type.enum';
import { PropertyOwner } from '../entities/property-owner.entity';
import { OwnershipStatus } from '../enums/ownership-status.enum';
import { OwnershipType } from '../enums/ownership-type.enum';
import { LegalTimelineEvent } from '../entities/legal-timeline-event.entity';
import { LegalEventPublisher } from './legal-event.publisher';

@Injectable()
export class PossessionsService {
    constructor(
        private readonly possessionRepo: PossessionRepository,
        private readonly bookingRepo: BookingRepository,
        private readonly unitRepo: UnitRepository,
        private readonly reservationRepo: ReservationRepository,
        private readonly registrationRepo: RegistrationRepository,
        private readonly ledgersService: CustomerLedgersService,
        private readonly documentRepo: CustomerDocumentRepository,
        private readonly checklistRepo: HandoverChecklistRepository,
        private readonly ownerRepo: PropertyOwnerRepository,
        private readonly timelineRepo: LegalTimelineEventRepository,
        private readonly auditEventRepo: AuditEventRepository,
        private readonly dataSource: DataSource,
        private readonly configService: ConfigService,
        private readonly eventPublisher: LegalEventPublisher,
    ) {}

    private validateStatusTransition(oldStatus: PossessionStatus, newStatus: PossessionStatus) {
        const validTransitions: Record<PossessionStatus, PossessionStatus[]> = {
            [PossessionStatus.NOT_READY]: [PossessionStatus.READY, PossessionStatus.ON_HOLD],
            [PossessionStatus.READY]: [PossessionStatus.SCHEDULED, PossessionStatus.ON_HOLD],
            [PossessionStatus.SCHEDULED]: [PossessionStatus.COMPLETED, PossessionStatus.ON_HOLD],
            [PossessionStatus.ON_HOLD]: [PossessionStatus.READY, PossessionStatus.SCHEDULED],
            [PossessionStatus.COMPLETED]: [],
        };

        const allowed = validTransitions[oldStatus] || [];
        if (!allowed.includes(newStatus)) {
            throw new BadRequestException(`Invalid possession status transition from ${oldStatus} to ${newStatus}`);
        }
    }

    private async logEvents(
        manager: EntityManager,
        action: string,
        possession: Possession,
        userId?: string,
        correlationId?: string,
        metadata?: any
    ) {
        const corrId = correlationId || uuidv4();

        const auditEvent = {
            eventType: AuditEventType.CRM_EVENT,
            module: 'CRM',
            action,
            entityType: 'Possession',
            entityId: possession.id,
            metadata: {
                possessionId: possession.id,
                status: possession.status,
                ...metadata,
                timestamp: new Date().toISOString(),
            },
            userId,
            correlationId: corrId,
        };
        await manager.save(AuditEvent, auditEvent);

        const timelineEvent = new LegalTimelineEvent();
        timelineEvent.entityType = 'Possession';
        timelineEvent.entityId = possession.id;
        timelineEvent.customerId = possession.customerId;
        timelineEvent.bookingId = possession.bookingId;
        timelineEvent.eventName = action;
        timelineEvent.eventTime = new Date();
        timelineEvent.metadata = {
            status: possession.status,
            correlationId: corrId,
            ...metadata,
        };
        await manager.save(LegalTimelineEvent, timelineEvent);
    }

    async createPossession(dto: CreatePossessionDto, userId?: string, correlationId?: string): Promise<Possession> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();

        const corrId = correlationId || uuidv4();

        try {
            const booking = await this.bookingRepo.findById(dto.bookingId);
            if (!booking) {
                throw new NotFoundException(`Booking with ID ${dto.bookingId} not found`);
            }

            // Ensure duplicate possession is protected
            const existing = await this.possessionRepo.findByBooking(dto.bookingId);
            if (existing) {
                throw new BadRequestException(`Possession record already exists for booking ${dto.bookingId}`);
            }

            const possession = new Possession();
            possession.bookingId = dto.bookingId;
            possession.customerId = dto.customerId;
            possession.status = PossessionStatus.NOT_READY;
            possession.scheduledDate = dto.scheduledDate ? new Date(dto.scheduledDate) : null;
            possession.remarks = dto.remarks || null;
            possession.keysDelivered = false;

            const saved = await queryRunner.manager.save(Possession, possession);
            await this.logEvents(queryRunner.manager, 'POSSESSION_CREATED', saved, userId, corrId);

            await queryRunner.commitTransaction();
            return saved;
        } catch (err) {
            await queryRunner.rollbackTransaction();
            throw err;
        } finally {
            await queryRunner.release();
        }
    }

    async updatePossession(id: string, dto: UpdatePossessionDto, userId?: string, correlationId?: string): Promise<Possession> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();

        const corrId = correlationId || uuidv4();

        try {
            const possession = await queryRunner.manager.findOne(Possession, { where: { id } });
            if (!possession) {
                throw new NotFoundException(`Possession with ID ${id} not found`);
            }

            if (dto.scheduledDate !== undefined) {
                possession.scheduledDate = dto.scheduledDate ? new Date(dto.scheduledDate) : null;
            }
            if (dto.completedDate !== undefined) {
                possession.completedDate = dto.completedDate ? new Date(dto.completedDate) : null;
            }
            if (dto.remarks !== undefined) {
                possession.remarks = dto.remarks;
            }
            if (dto.keysDelivered !== undefined) {
                possession.keysDelivered = dto.keysDelivered;
            }
            if (dto.handoverBy !== undefined) {
                possession.handoverBy = dto.handoverBy;
            }

            const saved = await queryRunner.manager.save(Possession, possession);
            await this.logEvents(queryRunner.manager, 'POSSESSION_UPDATED', saved, userId, corrId);

            await queryRunner.commitTransaction();
            return saved;
        } catch (err) {
            await queryRunner.rollbackTransaction();
            throw err;
        } finally {
            await queryRunner.release();
        }
    }

    async transitionStatus(id: string, newStatus: PossessionStatus, userId?: string, correlationId?: string): Promise<Possession> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();

        const corrId = correlationId || uuidv4();

        try {
            const possession = await queryRunner.manager.findOne(Possession, { where: { id } });
            if (!possession) {
                throw new NotFoundException(`Possession with ID ${id} not found`);
            }

            this.validateStatusTransition(possession.status, newStatus);

            if (newStatus === PossessionStatus.COMPLETED) {
                // 1. Check booking status is BOOKED
                const booking = await this.bookingRepo.findById(possession.bookingId);
                if (!booking) {
                    throw new NotFoundException(`Booking with ID ${possession.bookingId} not found`);
                }
                if (booking.bookingStatus !== BookingStatus.BOOKED) {
                    throw new BadRequestException(`Booking status must be BOOKED. Current: ${booking.bookingStatus}`);
                }

                if (!booking.unitId) {
                    throw new BadRequestException('Booking has no associated unit');
                }
                if (!booking.projectId) {
                    throw new BadRequestException('Booking has no associated project');
                }

                // 2. Check unit status is BOOKED
                const unit = await this.unitRepo.findById(booking.unitId);
                if (!unit) {
                    throw new NotFoundException(`Unit with ID ${booking.unitId} not found`);
                }
                if (unit.status !== UnitStatus.BOOKED) {
                    throw new BadRequestException(`Unit status must be BOOKED. Current: ${unit.status}`);
                }

                // 3. Check unit reservation status is CONVERTED_TO_BOOKING
                const reservation = await this.reservationRepo.findByConvertedBooking(booking.id);
                if (!reservation || reservation.status !== ReservationStatus.CONVERTED_TO_BOOKING) {
                    throw new BadRequestException('Unit reservation status must be CONVERTED_TO_BOOKING');
                }

                // 4. Check registration status is COMPLETED
                const registration = await this.registrationRepo.findByBooking(possession.bookingId);
                if (!registration || registration.status !== RegistrationStatus.COMPLETED) {
                    throw new BadRequestException('Registration status must be COMPLETED');
                }

                // 5. Check outstanding balance is 0 via CustomerLedgersService
                const ledger = await this.ledgersService.getLedgerByBooking(possession.bookingId);
                if (!ledger) {
                    throw new BadRequestException('No financial ledger found for this booking');
                }
                if (Number(ledger.pendingAmount) !== 0) {
                    throw new BadRequestException(`Cannot complete possession. Outstanding balance is ${ledger.pendingAmount}, must be 0`);
                }

                // 6. Check mandatory documents are verified
                const docTypesConfig = this.configService.get<string>('MANDATORY_DOCUMENTS') || 'AADHAR,PAN,BOOKING_FORM,AGREEMENT_TO_SELL';
                const mandatoryTypes = docTypesConfig.split(',').map(s => s.trim().toUpperCase() as DocumentType);

                // Fetch customer verified documents
                const docs = await this.documentRepo.search({ customerId: possession.customerId, status: DocumentStatus.VERIFIED });
                const verifiedTypes = new Set(docs.map(d => d.documentType));

                for (const mandatoryType of mandatoryTypes) {
                    if (!verifiedTypes.has(mandatoryType)) {
                        throw new BadRequestException(`Mandatory document ${mandatoryType} is missing or not verified`);
                    }
                }

                // 7. Ensure all checklist items are completed
                const checklistItems = await this.checklistRepo.findByPossession(possession.id);
                if (checklistItems.length === 0) {
                    throw new BadRequestException('Handover checklist is empty. Create and complete checklist items first.');
                }
                const incomplete = checklistItems.filter(item => !item.completed);
                if (incomplete.length > 0) {
                    throw new BadRequestException(`Cannot complete possession because ${incomplete.length} checklist items are pending`);
                }

                possession.completedDate = possession.completedDate || new Date();
                possession.keysDelivered = true;
                possession.handoverBy = userId;

                // 8. Idempotent PropertyOwner creation
                const existingOwnerByBooking = await this.ownerRepo.findByBooking(possession.bookingId);
                const existingOwnerByUnit = await this.ownerRepo.findByUnit(booking.unitId!);

                let ownerRecord = existingOwnerByBooking || existingOwnerByUnit;
                if (!ownerRecord) {
                    const owner = new PropertyOwner();
                    owner.customerId = possession.customerId;
                    owner.bookingId = possession.bookingId;
                    owner.unitId = booking.unitId!;
                    owner.projectId = booking.projectId!;
                    owner.ownershipStatus = OwnershipStatus.ACTIVE;
                    owner.ownershipStartDate = new Date();
                    owner.ownershipType = OwnershipType.PRIMARY;
                    owner.remarks = 'Possession completed, primary ownership handover';
                    ownerRecord = await queryRunner.manager.save(PropertyOwner, owner);
                    await this.logEvents(queryRunner.manager, 'PROPERTY_OWNER_CREATED', possession, userId, corrId, { ownerId: ownerRecord.id });
                }
            }

            possession.status = newStatus;

            const saved = await queryRunner.manager.save(Possession, possession);
            await this.logEvents(queryRunner.manager, `POSSESSION_${newStatus}`, saved, userId, corrId);

            // Publish Domain Events
            if (newStatus === PossessionStatus.SCHEDULED) {
                this.eventPublisher.publish({
                    eventId: uuidv4(),
                    correlationId: corrId,
                    entityType: 'Possession',
                    entityId: saved.id,
                    customerId: saved.customerId,
                    bookingId: saved.bookingId,
                    userId,
                    eventName: 'PossessionScheduledEvent',
                    metadata: {
                        scheduledDate: saved.scheduledDate?.toISOString(),
                    },
                });
            } else if (newStatus === PossessionStatus.COMPLETED) {
                this.eventPublisher.publish({
                    eventId: uuidv4(),
                    correlationId: corrId,
                    entityType: 'Possession',
                    entityId: saved.id,
                    customerId: saved.customerId,
                    bookingId: saved.bookingId,
                    userId,
                    eventName: 'PossessionCompletedEvent',
                    metadata: {
                        completedDate: saved.completedDate?.toISOString(),
                        keysDelivered: saved.keysDelivered,
                    },
                });
            }

            await queryRunner.commitTransaction();
            return saved;
        } catch (err) {
            await queryRunner.rollbackTransaction();
            throw err;
        } finally {
            await queryRunner.release();
        }
    }

    async getPossession(id: string): Promise<Possession> {
        const possession = await this.possessionRepo.findById(id);
        if (!possession) {
            throw new NotFoundException(`Possession with ID ${id} not found`);
        }
        return possession;
    }

    async searchPossessions(filters: PossessionSearchDto): Promise<{ items: Possession[]; total: number }> {
        return this.possessionRepo.paginate(filters);
    }

    async deletePossession(id: string, userId?: string, correlationId?: string): Promise<void> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();

        const corrId = correlationId || uuidv4();

        try {
            const possession = await queryRunner.manager.findOne(Possession, { where: { id } });
            if (!possession) {
                throw new NotFoundException(`Possession with ID ${id} not found`);
            }

            // Soft-delete protection: cannot delete if status is COMPLETED
            if (possession.status === PossessionStatus.COMPLETED) {
                throw new ConflictException('Cannot delete possession because its status is COMPLETED');
            }

            await queryRunner.manager.softDelete(Possession, id);

            const auditEvent = {
                eventType: AuditEventType.CRM_EVENT,
                module: 'CRM',
                action: 'POSSESSION_DELETED',
                entityType: 'Possession',
                entityId: id,
                metadata: {
                    possessionId: id,
                    timestamp: new Date().toISOString(),
                },
                userId,
                correlationId: corrId,
            };
            await queryRunner.manager.save(AuditEvent, auditEvent);

            await queryRunner.commitTransaction();
        } catch (err) {
            await queryRunner.rollbackTransaction();
            throw err;
        } finally {
            await queryRunner.release();
        }
    }
}
