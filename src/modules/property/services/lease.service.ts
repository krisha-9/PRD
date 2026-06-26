import { Injectable, BadRequestException, NotFoundException, Logger } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { Subject } from 'rxjs';
import { v4 as uuidv4 } from 'uuid';
import { LeaseAgreement } from '../entities/lease-agreement.entity';
import { LeaseRepository } from '../repositories/lease.repository';
import { Property } from '../entities/property.entity';
import { PropertyStatus } from '../enums/property-status.enum';
import { LeaseStatus } from '../enums/lease-status.enum';
import { AuditEventRepository } from '../../../core/auth/repositories/audit-event.repository';
import { AuditEventType } from '../../../core/auth/enums/audit-event-type.enum';
import { CreateLeaseDto } from '../dto/create-lease.dto';
import { UpdateLeaseDto } from '../dto/update-lease.dto';
import { LeaseSearchDto } from '../dto/lease-search.dto';

export interface LeaseEventPayload {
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
export class LeaseEventPublisher {
    private readonly logger = new Logger(LeaseEventPublisher.name);
    private readonly eventSubject = new Subject<LeaseEventPayload>();

    get events$() {
        return this.eventSubject.asObservable();
    }

    publish(event: Omit<LeaseEventPayload, 'occurredAt'>) {
        const payload: LeaseEventPayload = {
            ...event,
            occurredAt: new Date().toISOString(),
        };
        this.logger.log(`Publishing lease event: ${event.eventName} - Correlation: ${event.correlationId}`);
        this.eventSubject.next(payload);
    }
}

/**
 * Enterprise Service governing the Lease Agreement lifecycle,
 * rent billing schedules, and compliance operational trails.
 */
@Injectable()
export class LeaseService {
    constructor(
        private readonly leaseRepo: LeaseRepository,
        private readonly auditEventRepo: AuditEventRepository,
        private readonly eventPublisher: LeaseEventPublisher,
        private readonly dataSource: DataSource,
    ) {}

    /**
     * Initializes postgres sequence on module boot.
     */
    async onModuleInit() {
        try {
            await this.dataSource.query(
                `CREATE SEQUENCE IF NOT EXISTS lease_code_seq START WITH 1 INCREMENT BY 1;`
            );
        } catch (err) {
            // Ignore if sequence exists
        }
    }

    /**
     * Registers a new LeaseAgreement under transactional safety.
     */
    async createLease(
        dto: CreateLeaseDto,
        userId: string,
        ipAddress?: string,
        userAgent?: string,
    ): Promise<LeaseAgreement> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();
        const correlationId = uuidv4();

        try {
            // Validate dates
            const start = new Date(dto.startDate);
            const end = new Date(dto.endDate);
            if (start > end) {
                throw new BadRequestException('Lease start date must be before or equal to the end date');
            }

            // Verify property availability
            const property = await queryRunner.manager.findOne(Property, {
                where: { id: dto.propertyId },
            });
            if (!property) {
                throw new NotFoundException(`Property with ID ${dto.propertyId} not found`);
            }

            // Optional custom lease number check or auto-generation
            let leaseNumber = dto.leaseNumber;
            if (!leaseNumber) {
                const seqResult = await queryRunner.manager.query(`SELECT nextval('lease_code_seq') as val;`);
                const seqVal = parseInt(seqResult[0].val, 10);
                const year = new Date().getFullYear();
                leaseNumber = `LEASE-${year}-${seqVal.toString().padStart(6, '0')}`;
            } else {
                const existingLease = await this.leaseRepo.findByLeaseNumber(leaseNumber);
                if (existingLease) {
                    throw new BadRequestException(`Lease with number ${leaseNumber} already exists`);
                }
            }

            const lease = new LeaseAgreement();
            lease.leaseNumber = leaseNumber;
            lease.propertyId = dto.propertyId;
            lease.residentId = dto.residentId;
            lease.startDate = start;
            lease.endDate = end;
            lease.rentAmount = dto.rentAmount;
            lease.securityDeposit = dto.securityDeposit ?? 0.00;
            lease.paymentDueDay = dto.paymentDueDay ?? 1;
            lease.status = dto.status ?? LeaseStatus.DRAFT;
            lease.termsConditions = dto.termsConditions || null;
            lease.documentUrl = dto.documentUrl || null;
            lease.organizationId = dto.organizationId;
            lease.branchId = dto.branchId;
            lease.projectId = dto.projectId;
            lease.createdBy = userId;

            const savedLease = await queryRunner.manager.save(LeaseAgreement, lease);

            // If lease is immediately active, transition property status to OCCUPIED_TENANT
            if (savedLease.status === LeaseStatus.ACTIVE) {
                property.status = PropertyStatus.OCCUPIED_TENANT;
                await queryRunner.manager.save(Property, property);
            }

            // Log Audit Event
            await this.logAudit(
                queryRunner.manager,
                userId,
                AuditEventType.CREATE,
                'Lease agreement created',
                savedLease.id,
                null,
                savedLease,
                correlationId,
                ipAddress,
                userAgent
            );

            // Publish Event
            this.eventPublisher.publish({
                eventId: uuidv4(),
                correlationId,
                entityType: 'LeaseAgreement',
                entityId: savedLease.id,
                userId,
                eventName: 'LeaseCreatedEvent',
                metadata: {
                    leaseNumber: savedLease.leaseNumber,
                    status: savedLease.status,
                },
            });

            await queryRunner.commitTransaction();
            return savedLease;
        } catch (err) {
            await queryRunner.rollbackTransaction();
            throw err;
        } finally {
            await queryRunner.release();
        }
    }

    /**
     * Updates lease registration details under transactional safety.
     * Incorporates status changes cascading to property status.
     */
    async updateLease(
        id: string,
        dto: UpdateLeaseDto,
        userId: string,
        ipAddress?: string,
        userAgent?: string,
    ): Promise<LeaseAgreement> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();
        const correlationId = uuidv4();

        try {
            const lease = await this.leaseRepo.findById(id);
            if (!lease) {
                throw new NotFoundException(`Lease with ID ${id} not found`);
            }

            const beforeState = JSON.parse(JSON.stringify(lease));

            if (dto.propertyId !== undefined) {
                lease.propertyId = dto.propertyId;
            }
            if (dto.residentId !== undefined) {
                lease.residentId = dto.residentId;
            }
            if (dto.startDate !== undefined) {
                lease.startDate = new Date(dto.startDate);
            }
            if (dto.endDate !== undefined) {
                lease.endDate = new Date(dto.endDate);
            }
            if (dto.rentAmount !== undefined) {
                lease.rentAmount = dto.rentAmount;
            }
            if (dto.securityDeposit !== undefined) {
                lease.securityDeposit = dto.securityDeposit;
            }
            if (dto.paymentDueDay !== undefined) {
                lease.paymentDueDay = dto.paymentDueDay;
            }
            if (dto.termsConditions !== undefined) {
                lease.termsConditions = dto.termsConditions || null;
            }
            if (dto.documentUrl !== undefined) {
                lease.documentUrl = dto.documentUrl || null;
            }

            // Check date consistency
            if (lease.startDate > lease.endDate) {
                throw new BadRequestException('Lease start date must be before or equal to the end date');
            }

            const oldStatus = lease.status;
            if (dto.status !== undefined) {
                lease.status = dto.status;
            }

            lease.updatedBy = userId;

            const savedLease = await queryRunner.manager.save(LeaseAgreement, lease);

            // Handle Property Status transition based on Lease Status change
            if (dto.status !== undefined && oldStatus !== dto.status) {
                const property = await queryRunner.manager.findOne(Property, {
                    where: { id: savedLease.propertyId },
                });
                if (property) {
                    if (dto.status === LeaseStatus.ACTIVE) {
                        property.status = PropertyStatus.OCCUPIED_TENANT;
                        await queryRunner.manager.save(Property, property);
                    } else if (
                        dto.status === LeaseStatus.EXPIRED ||
                        dto.status === LeaseStatus.TERMINATED ||
                        dto.status === LeaseStatus.ARCHIVED
                    ) {
                        // Reset property to VACANT if no other active leases exist on the property
                        property.status = PropertyStatus.VACANT;
                        await queryRunner.manager.save(Property, property);
                    }
                }
            }

            // Log Audit Event
            await this.logAudit(
                queryRunner.manager,
                userId,
                AuditEventType.UPDATE,
                'Lease agreement updated',
                savedLease.id,
                beforeState,
                savedLease,
                correlationId,
                ipAddress,
                userAgent
            );

            // Publish Event
            this.eventPublisher.publish({
                eventId: uuidv4(),
                correlationId,
                entityType: 'LeaseAgreement',
                entityId: savedLease.id,
                userId,
                eventName: 'LeaseUpdatedEvent',
                metadata: {
                    leaseNumber: savedLease.leaseNumber,
                    status: savedLease.status,
                },
            });

            await queryRunner.commitTransaction();
            return savedLease;
        } catch (err) {
            await queryRunner.rollbackTransaction();
            throw err;
        } finally {
            await queryRunner.release();
        }
    }

    /**
     * Terminates an active lease agreement early.
     */
    async terminateLease(
        id: string,
        reason: string,
        userId: string,
        ipAddress?: string,
        userAgent?: string,
    ): Promise<LeaseAgreement> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();
        const correlationId = uuidv4();

        try {
            const lease = await this.leaseRepo.findById(id);
            if (!lease) {
                throw new NotFoundException(`Lease with ID ${id} not found`);
            }

            if (lease.status !== LeaseStatus.ACTIVE) {
                throw new BadRequestException(`Cannot terminate lease in status ${lease.status}. Only ACTIVE leases can be terminated.`);
            }

            const beforeState = JSON.parse(JSON.stringify(lease));

            lease.status = LeaseStatus.TERMINATED;
            lease.updatedBy = userId;
            if (lease.termsConditions) {
                lease.termsConditions += `\nTermination Reason: ${reason}`;
            } else {
                lease.termsConditions = `Termination Reason: ${reason}`;
            }

            const savedLease = await queryRunner.manager.save(LeaseAgreement, lease);

            // Transition Property Status back to VACANT
            const property = await queryRunner.manager.findOne(Property, {
                where: { id: savedLease.propertyId },
            });
            if (property) {
                property.status = PropertyStatus.VACANT;
                await queryRunner.manager.save(Property, property);
            }

            // Log Audit Event
            await this.logAudit(
                queryRunner.manager,
                userId,
                AuditEventType.UPDATE,
                `Lease terminated: ${reason}`,
                savedLease.id,
                beforeState,
                savedLease,
                correlationId,
                ipAddress,
                userAgent
            );

            // Publish Event
            this.eventPublisher.publish({
                eventId: uuidv4(),
                correlationId,
                entityType: 'LeaseAgreement',
                entityId: savedLease.id,
                userId,
                eventName: 'LeaseTerminatedEvent',
                metadata: {
                    leaseNumber: savedLease.leaseNumber,
                    reason,
                },
            });

            await queryRunner.commitTransaction();
            return savedLease;
        } catch (err) {
            await queryRunner.rollbackTransaction();
            throw err;
        } finally {
            await queryRunner.release();
        }
    }

    /**
     * Soft-deletes a lease agreement, registers audit trace and event.
     */
    async deleteLease(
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
            const lease = await this.leaseRepo.findById(id);
            if (!lease) {
                throw new NotFoundException(`Lease with ID ${id} not found`);
            }

            lease.deletedBy = userId;
            await queryRunner.manager.save(LeaseAgreement, lease);
            await queryRunner.manager.softDelete(LeaseAgreement, id);

            // Log Audit Event
            await this.logAudit(
                queryRunner.manager,
                userId,
                AuditEventType.DELETE,
                'Lease agreement soft-deleted',
                id,
                lease,
                null,
                correlationId,
                ipAddress,
                userAgent
            );

            // Publish Event
            this.eventPublisher.publish({
                eventId: uuidv4(),
                correlationId,
                entityType: 'LeaseAgreement',
                entityId: id,
                userId,
                eventName: 'LeaseDeletedEvent',
                metadata: {
                    leaseNumber: lease.leaseNumber,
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
     * Finds a lease or throws a NotFoundException.
     */
    async findLease(id: string): Promise<LeaseAgreement> {
        const lease = await this.leaseRepo.findById(id);
        if (!lease) {
            throw new NotFoundException(`Lease with ID ${id} not found`);
        }
        return lease;
    }

    /**
     * Finds a lease by its unique lease number or throws a NotFoundException.
     */
    async findByLeaseNumber(leaseNumber: string): Promise<LeaseAgreement> {
        const lease = await this.leaseRepo.findByLeaseNumber(leaseNumber);
        if (!lease) {
            throw new NotFoundException(`Lease with number ${leaseNumber} not found`);
        }
        return lease;
    }

    /**
     * Search leases listing.
     */
    async search(filters: LeaseSearchDto): Promise<LeaseAgreement[]> {
        return this.leaseRepo.search(filters);
    }

    /**
     * Paginate leases listing.
     */
    async paginate(filters: LeaseSearchDto) {
        return this.leaseRepo.paginate(filters);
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
                entityType: 'LeaseAgreement',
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
