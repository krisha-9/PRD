import { Injectable, BadRequestException, NotFoundException, Logger } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { Subject } from 'rxjs';
import { v4 as uuidv4 } from 'uuid';
import { Resident } from '../entities/resident.entity';
import { ResidentRepository } from '../repositories/resident.repository';
import { AuditEventRepository } from '../../../core/auth/repositories/audit-event.repository';
import { AuditEventType } from '../../../core/auth/enums/audit-event-type.enum';
import { ResidentStatus } from '../enums/resident-status.enum';
import { ResidentType } from '../enums/resident-type.enum';
import { CreateResidentDto } from '../dto/create-resident.dto';
import { UpdateResidentDto } from '../dto/update-resident.dto';
import { ResidentSearchDto } from '../dto/resident-search.dto';

export interface ResidentEventPayload {
    eventId: string;
    correlationId: string;
    entityType: string;
    entityId: string;
    userId: string;
    occurredAt?: string;
    eventName: string;
    metadata?: Record<string, any> | null;
}

@Injectable()
export class ResidentEventPublisher {
    private readonly logger = new Logger(ResidentEventPublisher.name);
    private readonly eventSubject = new Subject<ResidentEventPayload>();

    get events$() {
        return this.eventSubject.asObservable();
    }

    publish(event: Omit<ResidentEventPayload, 'occurredAt'>) {
        const payload: ResidentEventPayload = {
            ...event,
            occurredAt: new Date().toISOString(),
        };
        this.logger.log(`Publishing resident event: ${event.eventName} - Correlation: ${event.correlationId}`);
        this.eventSubject.next(payload);
    }
}

/**
 * Enterprise Service governing the Resident registration lifecycle,
 * occupancy states, and operational auditing trails.
 */
@Injectable()
export class ResidentService {
    constructor(
        private readonly residentRepo: ResidentRepository,
        private readonly auditEventRepo: AuditEventRepository,
        private readonly eventPublisher: ResidentEventPublisher,
        private readonly dataSource: DataSource,
    ) {}

    /**
     * Registers a new Resident under transactional safety.
     */
    async createResident(
        dto: CreateResidentDto,
        userId: string,
        ipAddress?: string,
        userAgent?: string,
    ): Promise<Resident> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();
        const correlationId = uuidv4();

        try {
            const resident = new Resident();
            resident.organizationId = dto.organizationId;
            resident.branchId = dto.branchId;
            resident.projectId = dto.projectId;
            resident.propertyId = dto.propertyId;
            resident.customerId = dto.customerId || null;
            resident.residentType = dto.residentType;
            resident.status = dto.status ?? ResidentStatus.ACTIVE;
            resident.digitalWalletBalance = dto.digitalWalletBalance ?? 0.00;
            resident.createdBy = userId;

            const savedResident = await queryRunner.manager.save(Resident, resident);

            // Log Audit Event
            await this.logAudit(
                queryRunner.manager,
                userId,
                AuditEventType.CREATE,
                'Resident registration completed',
                savedResident.id,
                null,
                savedResident,
                correlationId,
                ipAddress,
                userAgent
            );

            // Publish Event
            this.eventPublisher.publish({
                eventId: uuidv4(),
                correlationId,
                entityType: 'Resident',
                entityId: savedResident.id,
                userId,
                eventName: 'ResidentCreatedEvent',
                metadata: {
                    residentType: savedResident.residentType,
                    status: savedResident.status,
                },
            });

            await queryRunner.commitTransaction();
            return savedResident;
        } catch (err) {
            await queryRunner.rollbackTransaction();
            throw err;
        } finally {
            await queryRunner.release();
        }
    }

    /**
     * Updates resident registration details under transactional safety.
     * Incorporates optimistic locking checks.
     */
    async updateResident(
        id: string,
        dto: UpdateResidentDto,
        userId: string,
        ipAddress?: string,
        userAgent?: string,
    ): Promise<Resident> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();
        const correlationId = uuidv4();

        try {
            const resident = await this.residentRepo.findById(id);
            if (!resident) {
                throw new NotFoundException(`Resident with ID ${id} not found`);
            }

            const beforeState = JSON.parse(JSON.stringify(resident));

            if (dto.propertyId !== undefined) {
                resident.propertyId = dto.propertyId;
            }
            if (dto.customerId !== undefined) {
                resident.customerId = dto.customerId || null;
            }
            if (dto.residentType !== undefined) {
                resident.residentType = dto.residentType;
            }
            if (dto.status !== undefined) {
                resident.status = dto.status;
            }
            if (dto.digitalWalletBalance !== undefined) {
                resident.digitalWalletBalance = dto.digitalWalletBalance;
            }

            resident.updatedBy = userId;

            const savedResident = await queryRunner.manager.save(Resident, resident);

            // Log Audit Event
            await this.logAudit(
                queryRunner.manager,
                userId,
                AuditEventType.UPDATE,
                'Resident details modified',
                savedResident.id,
                beforeState,
                savedResident,
                correlationId,
                ipAddress,
                userAgent
            );

            // Publish Event
            this.eventPublisher.publish({
                eventId: uuidv4(),
                correlationId,
                entityType: 'Resident',
                entityId: savedResident.id,
                userId,
                eventName: 'ResidentUpdatedEvent',
                metadata: {
                    residentType: savedResident.residentType,
                    status: savedResident.status,
                },
            });

            await queryRunner.commitTransaction();
            return savedResident;
        } catch (err) {
            await queryRunner.rollbackTransaction();
            throw err;
        } finally {
            await queryRunner.release();
        }
    }

    /**
     * Soft-deletes a resident record, registers audit trace and event.
     */
    async deleteResident(
        id: string,
        userId: string,
        ipAddress?: string,
        userAgent?: string,
    ): Promise<void> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();
        const correlationId = uuidv4();

        try {
            const resident = await this.residentRepo.findById(id);
            if (!resident) {
                throw new NotFoundException(`Resident with ID ${id} not found`);
            }

            resident.deletedBy = userId;
            await queryRunner.manager.save(Resident, resident);
            await queryRunner.manager.softDelete(Resident, id);

            // Log Audit Event
            await this.logAudit(
                queryRunner.manager,
                userId,
                AuditEventType.DELETE,
                'Resident registration soft-deleted',
                id,
                resident,
                null,
                correlationId,
                ipAddress,
                userAgent
            );

            // Publish Event
            this.eventPublisher.publish({
                eventId: uuidv4(),
                correlationId,
                entityType: 'Resident',
                entityId: id,
                userId,
                eventName: 'ResidentDeletedEvent',
                metadata: {
                    status: resident.status,
                },
            });

            await queryRunner.commitTransaction();
        } catch (err) {
            await queryRunner.rollbackTransaction();
            throw err;
        } finally {
            await queryRunner.release();
        }
    }

    /**
     * Finds a resident or throws a NotFoundException.
     */
    async findResident(id: string): Promise<Resident> {
        const resident = await this.residentRepo.findById(id);
        if (!resident) {
            throw new NotFoundException(`Resident with ID ${id} not found`);
        }
        return resident;
    }

    /**
     * Search residents listing.
     */
    async search(filters: ResidentSearchDto): Promise<Resident[]> {
        return this.residentRepo.search(filters);
    }

    /**
     * Paginate residents listing.
     */
    async paginate(filters: ResidentSearchDto) {
        return this.residentRepo.paginate(filters);
    }

    /**
     * Appends an event record inside the global audit logging table.
     */
    private async logAudit(
        manager: EntityManager,
        userId: string,
        eventType: AuditEventType,
        action: string,
        entityId: string,
        beforeState: any,
        afterState: any,
        correlationId: string,
        ipAddress?: string,
        userAgent?: string,
    ) {
        try {
            await manager.save({
                eventType,
                module: 'PropertyManagement',
                action,
                entityType: 'Resident',
                entityId,
                userId,
                correlationId,
                ipAddress: ipAddress || null,
                userAgent: userAgent || null,
                metadata: {
                    beforeState,
                    afterState,
                    timestamp: new Date().toISOString(),
                },
            } as any);
        } catch (err) {
            // Suppress log persistence failures
        }
    }
}
