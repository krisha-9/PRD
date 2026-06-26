import { Injectable, NotFoundException, BadRequestException, ConflictException, OnModuleInit } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { AgreementRepository } from '../repositories/agreement.repository';
import { RegistrationRepository } from '../repositories/registration.repository';
import { LegalTimelineEventRepository } from '../repositories/legal-timeline-event.repository';
import { BookingRepository } from '../repositories/booking.repository';
import { AuditEventRepository } from '../../../core/auth/repositories/audit-event.repository';
import { AuditEvent } from '../../../core/auth/entities/audit-event.entity';
import { AuditEventType } from '../../../core/auth/enums/audit-event-type.enum';
import { CreateAgreementDto } from '../dto/create-agreement.dto';
import { UpdateAgreementDto } from '../dto/update-agreement.dto';
import { AgreementSearchDto } from '../dto/agreement-search.dto';
import { Agreement } from '../entities/agreement.entity';
import { AgreementStatus } from '../enums/agreement-status.enum';
import { LegalTimelineEvent } from '../entities/legal-timeline-event.entity';
import { LegalEventPublisher } from './legal-event.publisher';

@Injectable()
export class AgreementsService implements OnModuleInit {
    constructor(
        private readonly agreementRepo: AgreementRepository,
        private readonly registrationRepo: RegistrationRepository,
        private readonly timelineRepo: LegalTimelineEventRepository,
        private readonly bookingRepo: BookingRepository,
        private readonly auditEventRepo: AuditEventRepository,
        private readonly dataSource: DataSource,
        private readonly eventPublisher: LegalEventPublisher,
    ) {}

    async onModuleInit() {
        try {
            await this.agreementRepo.getQueryBuilder('agreement').connection.query(
                `CREATE SEQUENCE IF NOT EXISTS legal_agreement_number_seq START WITH 1 INCREMENT BY 1;`
            );
        } catch (err) {
            // Ignore
        }
    }

    private async generateAgreementNumber(): Promise<string> {
        const result = await this.agreementRepo.getQueryBuilder('agreement').connection.query(
            `SELECT nextval('legal_agreement_number_seq') as val;`
        );
        const nextVal = parseInt(result[0].val, 10);
        const year = new Date().getFullYear();
        return `AGR-${year}-${nextVal.toString().padStart(6, '0')}`;
    }

    private validateStatusTransition(oldStatus: AgreementStatus, newStatus: AgreementStatus) {
        const validTransitions: Record<AgreementStatus, AgreementStatus[]> = {
            [AgreementStatus.DRAFT]: [AgreementStatus.UNDER_REVIEW, AgreementStatus.CANCELLED],
            [AgreementStatus.UNDER_REVIEW]: [AgreementStatus.APPROVED, AgreementStatus.REJECTED, AgreementStatus.CANCELLED],
            [AgreementStatus.APPROVED]: [AgreementStatus.EXECUTED, AgreementStatus.CANCELLED, AgreementStatus.ARCHIVED],
            [AgreementStatus.EXECUTED]: [AgreementStatus.CANCELLED, AgreementStatus.ARCHIVED],
            [AgreementStatus.REJECTED]: [AgreementStatus.DRAFT, AgreementStatus.UNDER_REVIEW, AgreementStatus.CANCELLED],
            [AgreementStatus.CANCELLED]: [],
            [AgreementStatus.ARCHIVED]: [],
        };

        const allowed = validTransitions[oldStatus] || [];
        if (!allowed.includes(newStatus)) {
            throw new BadRequestException(`Invalid agreement status transition from ${oldStatus} to ${newStatus}`);
        }
    }

    private async logEvents(
        manager: EntityManager,
        action: string,
        agreement: Agreement,
        userId?: string,
        correlationId?: string,
        metadata?: any
    ) {
        const corrId = correlationId || uuidv4();

        // Save audit event
        const auditEvent = {
            eventType: AuditEventType.CRM_EVENT,
            module: 'CRM',
            action,
            entityType: 'Agreement',
            entityId: agreement.id,
            metadata: {
                agreementId: agreement.id,
                agreementNumber: agreement.agreementNumber,
                status: agreement.status,
                version: agreement.agreementVersion,
                ...metadata,
                timestamp: new Date().toISOString(),
            },
            userId,
            correlationId: corrId,
        };
        await manager.save(AuditEvent, auditEvent);

        // Save LegalTimelineEvent
        const timelineEvent = new LegalTimelineEvent();
        timelineEvent.entityType = 'Agreement';
        timelineEvent.entityId = agreement.id;
        timelineEvent.customerId = agreement.customerId;
        timelineEvent.bookingId = agreement.bookingId;
        timelineEvent.eventName = action;
        timelineEvent.eventTime = new Date();
        timelineEvent.metadata = {
            agreementNumber: agreement.agreementNumber,
            status: agreement.status,
            version: agreement.agreementVersion,
            correlationId: corrId,
            ...metadata,
        };
        await manager.save(LegalTimelineEvent, timelineEvent);
    }

    async createAgreement(dto: CreateAgreementDto, userId?: string, correlationId?: string): Promise<Agreement> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();

        const corrId = correlationId || uuidv4();

        try {
            const booking = await this.bookingRepo.findById(dto.bookingId);
            if (!booking) {
                throw new NotFoundException(`Booking with ID ${dto.bookingId} not found`);
            }

            const agreement = new Agreement();
            agreement.customerId = dto.customerId;
            agreement.bookingId = dto.bookingId;
            agreement.agreementDate = new Date(dto.agreementDate);
            agreement.agreementValue = dto.agreementValue;
            agreement.remarks = dto.remarks;
            agreement.agreementNumber = await this.generateAgreementNumber();
            agreement.status = AgreementStatus.DRAFT;
            agreement.agreementVersion = 1;
            agreement.parentAgreementId = null;
            agreement.createdBy = userId;

            const saved = await queryRunner.manager.save(Agreement, agreement);

            await this.logEvents(queryRunner.manager, 'AGREEMENT_CREATED', saved, userId, corrId);

            await queryRunner.commitTransaction();
            return saved;
        } catch (err) {
            await queryRunner.rollbackTransaction();
            throw err;
        } finally {
            await queryRunner.release();
        }
    }

    async updateAgreement(id: string, dto: UpdateAgreementDto, userId?: string, correlationId?: string): Promise<Agreement> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();

        const corrId = correlationId || uuidv4();

        try {
            const agreement = await queryRunner.manager.findOne(Agreement, { where: { id } });
            if (!agreement) {
                throw new NotFoundException(`Agreement with ID ${id} not found`);
            }

            if (agreement.status === AgreementStatus.APPROVED || agreement.status === AgreementStatus.EXECUTED) {
                // Duplicate agreement on update after approval, archiving old version status to ARCHIVED
                const rootId = agreement.parentAgreementId || agreement.id;

                // Rename old agreement number to release the main number for the new active version
                const oldNumber = agreement.agreementNumber;
                agreement.agreementNumber = `${oldNumber}-V${agreement.agreementVersion}`;
                agreement.status = AgreementStatus.ARCHIVED;
                agreement.updatedBy = userId;

                await queryRunner.manager.save(Agreement, agreement);
                await this.logEvents(queryRunner.manager, 'AGREEMENT_ARCHIVED', agreement, userId, corrId, { originalNumber: oldNumber });

                // Create new version
                const newAgreement = new Agreement();
                newAgreement.customerId = agreement.customerId;
                newAgreement.bookingId = agreement.bookingId;
                newAgreement.agreementDate = dto.agreementDate ? new Date(dto.agreementDate) : agreement.agreementDate;
                newAgreement.agreementValue = dto.agreementValue !== undefined ? dto.agreementValue : agreement.agreementValue;
                newAgreement.remarks = dto.remarks !== undefined ? dto.remarks : agreement.remarks;
                newAgreement.agreementNumber = oldNumber; // Retain original agreement number
                newAgreement.status = AgreementStatus.DRAFT;
                newAgreement.agreementVersion = agreement.agreementVersion + 1;
                newAgreement.parentAgreementId = rootId;
                newAgreement.createdBy = userId;

                const saved = await queryRunner.manager.save(Agreement, newAgreement);
                await this.logEvents(queryRunner.manager, 'AGREEMENT_VERSION_CREATED', saved, userId, corrId, { parentAgreementId: rootId });

                await queryRunner.commitTransaction();
                return saved;
            } else {
                // In-place edit for DRAFT/UNDER_REVIEW/REJECTED
                if (dto.agreementDate) {
                    agreement.agreementDate = new Date(dto.agreementDate);
                }
                if (dto.agreementValue !== undefined) {
                    agreement.agreementValue = dto.agreementValue;
                }
                if (dto.remarks !== undefined) {
                    agreement.remarks = dto.remarks;
                }
                agreement.updatedBy = userId;

                const saved = await queryRunner.manager.save(Agreement, agreement);
                await this.logEvents(queryRunner.manager, 'AGREEMENT_UPDATED', saved, userId, corrId);

                await queryRunner.commitTransaction();
                return saved;
            }
        } catch (err) {
            await queryRunner.rollbackTransaction();
            throw err;
        } finally {
            await queryRunner.release();
        }
    }

    async transitionStatus(id: string, newStatus: AgreementStatus, userId?: string, correlationId?: string): Promise<Agreement> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();

        const corrId = correlationId || uuidv4();

        try {
            const agreement = await queryRunner.manager.findOne(Agreement, { where: { id } });
            if (!agreement) {
                throw new NotFoundException(`Agreement with ID ${id} not found`);
            }

            this.validateStatusTransition(agreement.status, newStatus);

            agreement.status = newStatus;
            agreement.updatedBy = userId;

            // eSign details
            if (newStatus === AgreementStatus.EXECUTED) {
                agreement.signedByCustomerAt = new Date();
                agreement.signedByCompanyAt = new Date();
                agreement.isESigned = true;
                agreement.customerSignatureId = uuidv4();
                agreement.companySignatureId = uuidv4();
            }

            const saved = await queryRunner.manager.save(Agreement, agreement);
            await this.logEvents(queryRunner.manager, `AGREEMENT_${newStatus}`, saved, userId, corrId);

            // Publish Domain Event
            if (newStatus === AgreementStatus.APPROVED) {
                this.eventPublisher.publish({
                    eventId: uuidv4(),
                    correlationId: corrId,
                    entityType: 'Agreement',
                    entityId: saved.id,
                    customerId: saved.customerId,
                    bookingId: saved.bookingId,
                    userId,
                    eventName: 'AgreementApprovedEvent',
                    metadata: {
                        agreementNumber: saved.agreementNumber,
                        version: saved.agreementVersion,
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

    async getAgreement(id: string): Promise<Agreement> {
        const agreement = await this.agreementRepo.findById(id);
        if (!agreement) {
            throw new NotFoundException(`Agreement with ID ${id} not found`);
        }
        return agreement;
    }

    async getAgreementHistory(id: string): Promise<Agreement[]> {
        const agreement = await this.agreementRepo.findById(id);
        if (!agreement) {
            throw new NotFoundException(`Agreement with ID ${id} not found`);
        }
        const rootId = agreement.parentAgreementId || agreement.id;
        
        // Query root agreement + all descendants
        const qb = this.agreementRepo.getQueryBuilder('agreement');
        qb.where('agreement.id = :rootId OR agreement.parentAgreementId = :rootId', { rootId });
        qb.orderBy('agreement.agreementVersion', 'ASC');
        return qb.getMany();
    }

    async searchAgreements(filters: AgreementSearchDto): Promise<{ items: Agreement[]; total: number }> {
        return this.agreementRepo.paginate(filters);
    }

    async deleteAgreement(id: string, userId?: string, correlationId?: string): Promise<void> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();

        const corrId = correlationId || uuidv4();

        try {
            const agreement = await queryRunner.manager.findOne(Agreement, { where: { id } });
            if (!agreement) {
                throw new NotFoundException(`Agreement with ID ${id} not found`);
            }

            // Soft delete protection: cannot delete if registration exists for booking
            const registration = await this.registrationRepo.findByBooking(agreement.bookingId);
            if (registration) {
                throw new ConflictException(`Cannot delete agreement because a registration exists for booking ${agreement.bookingId}`);
            }

            await queryRunner.manager.softDelete(Agreement, id);

            // Log event via raw audit event since entity is soft-deleted
            const auditEvent = {
                eventType: AuditEventType.CRM_EVENT,
                module: 'CRM',
                action: 'AGREEMENT_DELETED',
                entityType: 'Agreement',
                entityId: id,
                metadata: {
                    agreementId: id,
                    agreementNumber: agreement.agreementNumber,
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
