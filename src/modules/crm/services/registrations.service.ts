import { Injectable, NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { RegistrationRepository } from '../repositories/registration.repository';
import { AgreementRepository } from '../repositories/agreement.repository';
import { PossessionRepository } from '../repositories/possession.repository';
import { LegalTimelineEventRepository } from '../repositories/legal-timeline-event.repository';
import { BookingRepository } from '../repositories/booking.repository';
import { AuditEventRepository } from '../../../core/auth/repositories/audit-event.repository';
import { AuditEvent } from '../../../core/auth/entities/audit-event.entity';
import { AuditEventType } from '../../../core/auth/enums/audit-event-type.enum';
import { CreateRegistrationDto } from '../dto/create-registration.dto';
import { UpdateRegistrationDto } from '../dto/update-registration.dto';
import { RegistrationSearchDto } from '../dto/registration-search.dto';
import { Registration } from '../entities/registration.entity';
import { RegistrationStatus } from '../enums/registration-status.enum';
import { LegalTimelineEvent } from '../entities/legal-timeline-event.entity';
import { LegalEventPublisher } from './legal-event.publisher';

@Injectable()
export class RegistrationsService {
    constructor(
        private readonly registrationRepo: RegistrationRepository,
        private readonly agreementRepo: AgreementRepository,
        private readonly possessionRepo: PossessionRepository,
        private readonly timelineRepo: LegalTimelineEventRepository,
        private readonly bookingRepo: BookingRepository,
        private readonly auditEventRepo: AuditEventRepository,
        private readonly dataSource: DataSource,
        private readonly eventPublisher: LegalEventPublisher,
    ) {}

    private validateStatusTransition(oldStatus: RegistrationStatus, newStatus: RegistrationStatus) {
        const validTransitions: Record<RegistrationStatus, RegistrationStatus[]> = {
            [RegistrationStatus.NOT_STARTED]: [RegistrationStatus.IN_PROGRESS, RegistrationStatus.CANCELLED],
            [RegistrationStatus.IN_PROGRESS]: [RegistrationStatus.SCHEDULED, RegistrationStatus.CANCELLED],
            [RegistrationStatus.SCHEDULED]: [RegistrationStatus.COMPLETED, RegistrationStatus.CANCELLED],
            [RegistrationStatus.COMPLETED]: [],
            [RegistrationStatus.CANCELLED]: [],
        };

        const allowed = validTransitions[oldStatus] || [];
        if (!allowed.includes(newStatus)) {
            throw new BadRequestException(`Invalid registration status transition from ${oldStatus} to ${newStatus}`);
        }
    }

    private async logEvents(
        manager: EntityManager,
        action: string,
        reg: Registration,
        userId?: string,
        correlationId?: string,
        metadata?: any
    ) {
        const corrId = correlationId || uuidv4();

        const auditEvent = {
            eventType: AuditEventType.CRM_EVENT,
            module: 'CRM',
            action,
            entityType: 'Registration',
            entityId: reg.id,
            metadata: {
                registrationId: reg.id,
                registrationNumber: reg.registrationNumber,
                status: reg.status,
                ...metadata,
                timestamp: new Date().toISOString(),
            },
            userId,
            correlationId: corrId,
        };
        await manager.save(AuditEvent, auditEvent);

        const timelineEvent = new LegalTimelineEvent();
        timelineEvent.entityType = 'Registration';
        timelineEvent.entityId = reg.id;
        timelineEvent.customerId = reg.customerId;
        timelineEvent.bookingId = reg.bookingId;
        timelineEvent.eventName = action;
        timelineEvent.eventTime = new Date();
        timelineEvent.metadata = {
            registrationNumber: reg.registrationNumber,
            status: reg.status,
            correlationId: corrId,
            ...metadata,
        };
        await manager.save(LegalTimelineEvent, timelineEvent);
    }

    async createRegistration(dto: CreateRegistrationDto, userId?: string, correlationId?: string): Promise<Registration> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();

        const corrId = correlationId || uuidv4();

        try {
            const booking = await this.bookingRepo.findById(dto.bookingId);
            if (!booking) {
                throw new NotFoundException(`Booking with ID ${dto.bookingId} not found`);
            }

            // Ensure active approved agreement exists
            const activeAgreement = await this.agreementRepo.findActiveAgreement(dto.bookingId);
            if (!activeAgreement) {
                throw new BadRequestException('An active approved agreement is required for registration');
            }

            // Ensure duplicate registration is protected
            const existing = await this.registrationRepo.findByBooking(dto.bookingId);
            if (existing) {
                throw new BadRequestException(`Registration record already exists for booking ${dto.bookingId}`);
            }

            const reg = new Registration();
            reg.bookingId = dto.bookingId;
            reg.customerId = dto.customerId;
            reg.status = RegistrationStatus.NOT_STARTED;
            reg.scheduledDate = dto.scheduledDate ? new Date(dto.scheduledDate) : null;
            reg.stampDuty = dto.stampDuty || null;
            reg.registrationFees = dto.registrationFees || null;
            reg.registrarOffice = dto.registrarOffice || null;
            reg.remarks = dto.remarks || null;

            const saved = await queryRunner.manager.save(Registration, reg);
            await this.logEvents(queryRunner.manager, 'REGISTRATION_CREATED', saved, userId, corrId);

            await queryRunner.commitTransaction();
            return saved;
        } catch (err) {
            await queryRunner.rollbackTransaction();
            throw err;
        } finally {
            await queryRunner.release();
        }
    }

    async updateRegistration(id: string, dto: UpdateRegistrationDto, userId?: string, correlationId?: string): Promise<Registration> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();

        const corrId = correlationId || uuidv4();

        try {
            const reg = await queryRunner.manager.findOne(Registration, { where: { id } });
            if (!reg) {
                throw new NotFoundException(`Registration with ID ${id} not found`);
            }

            // Ensure active approved agreement exists
            const activeAgreement = await this.agreementRepo.findActiveAgreement(reg.bookingId);
            if (!activeAgreement) {
                throw new BadRequestException('An active approved agreement is required for registration');
            }

            if (dto.scheduledDate !== undefined) {
                reg.scheduledDate = dto.scheduledDate ? new Date(dto.scheduledDate) : null;
            }
            if (dto.completedDate !== undefined) {
                reg.completedDate = dto.completedDate ? new Date(dto.completedDate) : null;
            }
            if (dto.stampDuty !== undefined) {
                reg.stampDuty = dto.stampDuty;
            }
            if (dto.registrationFees !== undefined) {
                reg.registrationFees = dto.registrationFees;
            }
            if (dto.registrarOffice !== undefined) {
                reg.registrarOffice = dto.registrarOffice;
            }
            if (dto.remarks !== undefined) {
                reg.remarks = dto.remarks;
            }
            if (dto.registrationNumber !== undefined) {
                reg.registrationNumber = dto.registrationNumber;
            }

            const saved = await queryRunner.manager.save(Registration, reg);
            await this.logEvents(queryRunner.manager, 'REGISTRATION_UPDATED', saved, userId, corrId);

            await queryRunner.commitTransaction();
            return saved;
        } catch (err) {
            await queryRunner.rollbackTransaction();
            throw err;
        } finally {
            await queryRunner.release();
        }
    }

    async transitionStatus(id: string, newStatus: RegistrationStatus, userId?: string, correlationId?: string): Promise<Registration> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();

        const corrId = correlationId || uuidv4();

        try {
            const reg = await queryRunner.manager.findOne(Registration, { where: { id } });
            if (!reg) {
                throw new NotFoundException(`Registration with ID ${id} not found`);
            }

            // Validate active agreement
            const activeAgreement = await this.agreementRepo.findActiveAgreement(reg.bookingId);
            if (!activeAgreement) {
                throw new BadRequestException('An active approved agreement is required for registration');
            }

            this.validateStatusTransition(reg.status, newStatus);

            reg.status = newStatus;

            if (newStatus === RegistrationStatus.COMPLETED) {
                if (!reg.registrationNumber) {
                    throw new BadRequestException('Registration number is required to complete registration');
                }
                reg.completedDate = reg.completedDate || new Date();
            }

            const saved = await queryRunner.manager.save(Registration, reg);
            await this.logEvents(queryRunner.manager, `REGISTRATION_${newStatus}`, saved, userId, corrId);

            // Publish domain event
            if (newStatus === RegistrationStatus.COMPLETED) {
                this.eventPublisher.publish({
                    eventId: uuidv4(),
                    correlationId: corrId,
                    entityType: 'Registration',
                    entityId: saved.id,
                    customerId: saved.customerId,
                    bookingId: saved.bookingId,
                    userId,
                    eventName: 'RegistrationCompletedEvent',
                    metadata: {
                        registrationNumber: saved.registrationNumber,
                        completedDate: saved.completedDate?.toISOString(),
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

    async getRegistration(id: string): Promise<Registration> {
        const reg = await this.registrationRepo.findById(id);
        if (!reg) {
            throw new NotFoundException(`Registration with ID ${id} not found`);
        }
        return reg;
    }

    async searchRegistrations(filters: RegistrationSearchDto): Promise<{ items: Registration[]; total: number }> {
        return this.registrationRepo.paginate(filters);
    }

    async deleteRegistration(id: string, userId?: string, correlationId?: string): Promise<void> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();

        const corrId = correlationId || uuidv4();

        try {
            const reg = await queryRunner.manager.findOne(Registration, { where: { id } });
            if (!reg) {
                throw new NotFoundException(`Registration with ID ${id} not found`);
            }

            // Soft-delete protection: cannot delete if possession exists for booking
            const possession = await this.possessionRepo.findByBooking(reg.bookingId);
            if (possession) {
                throw new ConflictException(`Cannot delete registration because a possession exists for booking ${reg.bookingId}`);
            }

            await queryRunner.manager.softDelete(Registration, id);

            const auditEvent = {
                eventType: AuditEventType.CRM_EVENT,
                module: 'CRM',
                action: 'REGISTRATION_DELETED',
                entityType: 'Registration',
                entityId: id,
                metadata: {
                    registrationId: id,
                    registrationNumber: reg.registrationNumber,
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
