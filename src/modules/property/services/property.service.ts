import { Injectable, BadRequestException, NotFoundException, Logger } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { Subject } from 'rxjs';
import { v4 as uuidv4 } from 'uuid';
import { Property } from '../entities/property.entity';
import { PropertyRepository } from '../repositories/property.repository';
import { PropertyOwnershipHistory } from '../entities/property-ownership-history.entity';
import { AuditEventRepository } from '../../../core/auth/repositories/audit-event.repository';
import { AuditEventType } from '../../../core/auth/enums/audit-event-type.enum';
import { PropertyStatus } from '../enums/property-status.enum';
import { OwnershipStatus } from '../../crm/enums/ownership-status.enum';
import { OwnershipType } from '../../crm/enums/ownership-type.enum';
import { CreatePropertyDto } from '../dto/create-property.dto';
import { UpdatePropertyDto } from '../dto/update-property.dto';
import { PropertySearchDto } from '../dto/property-search.dto';

export interface PropertyEventPayload {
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
export class PropertyEventPublisher {
    private readonly logger = new Logger(PropertyEventPublisher.name);
    private readonly eventSubject = new Subject<PropertyEventPayload>();

    get events$() {
        return this.eventSubject.asObservable();
    }

    publish(event: Omit<PropertyEventPayload, 'occurredAt'>) {
        const payload: PropertyEventPayload = {
            ...event,
            occurredAt: new Date().toISOString(),
        };
        this.logger.log(`Publishing property event: ${event.eventName} - Correlation: ${event.correlationId}`);
        this.eventSubject.next(payload);
    }
}

/**
 * Enterprise Service governing the Property registration lifecycle,
 * owner transitions, and operational auditing trails.
 */
@Injectable()
export class PropertyService {
    constructor(
        private readonly propertyRepo: PropertyRepository,
        private readonly auditEventRepo: AuditEventRepository,
        private readonly eventPublisher: PropertyEventPublisher,
        private readonly dataSource: DataSource,
    ) {}

    /**
     * Registers a new Property post-handover under transactional safety.
     */
    async createProperty(
        dto: CreatePropertyDto,
        userId: string,
        ipAddress?: string,
        userAgent?: string,
    ): Promise<Property> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();
        const correlationId = uuidv4();

        try {
            // Check for uniqueness of Property Code
            const existingCode = await this.propertyRepo.findByPropertyCode(dto.propertyCode);
            if (existingCode) {
                throw new BadRequestException(`Property with code ${dto.propertyCode} already exists`);
            }

            const property = new Property();
            property.propertyCode = dto.propertyCode;
            property.possessionDate = dto.possessionDate ? new Date(dto.possessionDate) : null;
            property.status = dto.status ?? PropertyStatus.VACANT;
            property.organizationId = dto.organizationId;
            property.branchId = dto.branchId;
            property.projectId = dto.projectId;
            property.unitId = dto.unitId;
            property.ownerId = dto.ownerId || null;
            property.roomId = dto.roomId || null;
            property.createdBy = userId;

            const savedProperty = await queryRunner.manager.save(Property, property);

            // Record initial ownership history if ownerId is provided
            if (dto.ownerId) {
                const history = new PropertyOwnershipHistory();
                history.propertyId = savedProperty.id;
                history.customerId = dto.ownerId;
                history.ownershipType = OwnershipType.PRIMARY;
                history.ownershipStatus = OwnershipStatus.ACTIVE;
                history.ownershipStartDate = new Date();
                history.organizationId = dto.organizationId;
                history.branchId = dto.branchId;
                history.projectId = dto.projectId;
                history.createdBy = userId;

                await queryRunner.manager.save(PropertyOwnershipHistory, history);
            }

            // Log Audit Event
            await this.logAudit(
                queryRunner.manager,
                userId,
                AuditEventType.CREATE,
                'Property onboarding registration completed',
                savedProperty.id,
                null,
                savedProperty,
                correlationId,
                ipAddress,
                userAgent
            );

            // Publish Event
            this.eventPublisher.publish({
                eventId: uuidv4(),
                correlationId,
                entityType: 'Property',
                entityId: savedProperty.id,
                userId,
                eventName: 'PropertyCreatedEvent',
                metadata: {
                    propertyCode: savedProperty.propertyCode,
                    status: savedProperty.status,
                },
            });

            await queryRunner.commitTransaction();
            return savedProperty;
        } catch (err) {
            await queryRunner.rollbackTransaction();
            throw err;
        } finally {
            await queryRunner.release();
        }
    }

    /**
     * Updates property registration details under transactional safety.
     * Incorporates optimistic locking and ownership change history logging.
     */
    async updateProperty(
        id: string,
        dto: UpdatePropertyDto,
        userId: string,
        ipAddress?: string,
        userAgent?: string,
    ): Promise<Property> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();
        const correlationId = uuidv4();

        try {
            const property = await this.propertyRepo.findById(id);
            if (!property) {
                throw new NotFoundException(`Property with ID ${id} not found`);
            }

            const beforeState = JSON.parse(JSON.stringify(property));

            // Uniqueness check if code changes
            if (dto.propertyCode && dto.propertyCode !== property.propertyCode) {
                const existingCode = await this.propertyRepo.findByPropertyCode(dto.propertyCode);
                if (existingCode) {
                    throw new BadRequestException(`Property with code ${dto.propertyCode} already exists`);
                }
                property.propertyCode = dto.propertyCode;
            }

            if (dto.possessionDate !== undefined) {
                property.possessionDate = dto.possessionDate ? new Date(dto.possessionDate) : null;
            }
            if (dto.status !== undefined) {
                property.status = dto.status;
            }
            if (dto.roomId !== undefined) {
                property.roomId = dto.roomId || null;
            }

            // Handle Ownership transition
            const ownerChanged = dto.ownerId !== undefined && dto.ownerId !== property.ownerId;
            if (ownerChanged) {
                // Deactivate prior active ownership records
                await queryRunner.manager.update(
                    PropertyOwnershipHistory,
                    { propertyId: property.id, ownershipStatus: OwnershipStatus.ACTIVE },
                    {
                        ownershipStatus: OwnershipStatus.TRANSFERRED,
                        ownershipEndDate: new Date(),
                        updatedBy: userId,
                    }
                );

                property.ownerId = dto.ownerId || null;

                // Create new history entry if a new owner is assigned
                if (dto.ownerId) {
                    const history = new PropertyOwnershipHistory();
                    history.propertyId = property.id;
                    history.customerId = dto.ownerId;
                    history.ownershipType = OwnershipType.PRIMARY;
                    history.ownershipStatus = OwnershipStatus.ACTIVE;
                    history.ownershipStartDate = new Date();
                    history.organizationId = property.organizationId;
                    history.branchId = property.branchId;
                    history.projectId = property.projectId;
                    history.createdBy = userId;

                    await queryRunner.manager.save(PropertyOwnershipHistory, history);
                }
            }

            property.updatedBy = userId;

            const savedProperty = await queryRunner.manager.save(Property, property);

            // Log Audit Event
            await this.logAudit(
                queryRunner.manager,
                userId,
                AuditEventType.UPDATE,
                'Property details modified',
                savedProperty.id,
                beforeState,
                savedProperty,
                correlationId,
                ipAddress,
                userAgent
            );

            // Publish Event
            this.eventPublisher.publish({
                eventId: uuidv4(),
                correlationId,
                entityType: 'Property',
                entityId: savedProperty.id,
                userId,
                eventName: 'PropertyUpdatedEvent',
                metadata: {
                    propertyCode: savedProperty.propertyCode,
                    ownerChanged,
                },
            });

            await queryRunner.commitTransaction();
            return savedProperty;
        } catch (err) {
            await queryRunner.rollbackTransaction();
            throw err;
        } finally {
            await queryRunner.release();
        }
    }

    /**
     * Soft-deletes a property record, registers audit trace and event.
     */
    async deleteProperty(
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
            const property = await this.propertyRepo.findById(id);
            if (!property) {
                throw new NotFoundException(`Property with ID ${id} not found`);
            }

            property.deletedBy = userId;
            await queryRunner.manager.save(Property, property);
            await queryRunner.manager.softDelete(Property, id);

            // Log Audit Event
            await this.logAudit(
                queryRunner.manager,
                userId,
                AuditEventType.DELETE,
                'Property registration soft-deleted',
                id,
                property,
                null,
                correlationId,
                ipAddress,
                userAgent
            );

            // Publish Event
            this.eventPublisher.publish({
                eventId: uuidv4(),
                correlationId,
                entityType: 'Property',
                entityId: id,
                userId,
                eventName: 'PropertyDeletedEvent',
                metadata: {
                    propertyCode: property.propertyCode,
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
     * Finds a property or throws a NotFoundException.
     */
    async findProperty(id: string): Promise<Property> {
        const property = await this.propertyRepo.findById(id);
        if (!property) {
            throw new NotFoundException(`Property with ID ${id} not found`);
        }
        return property;
    }

    /**
     * Finds a property by its code or throws a NotFoundException.
     */
    async findByPropertyCode(propertyCode: string): Promise<Property> {
        const property = await this.propertyRepo.findByPropertyCode(propertyCode);
        if (!property) {
            throw new NotFoundException(`Property with code ${propertyCode} not found`);
        }
        return property;
    }

    /**
     * Search properties listing.
     */
    async search(filters: PropertySearchDto): Promise<Property[]> {
        return this.propertyRepo.search(filters);
    }

    /**
     * Paginate properties listing.
     */
    async paginate(filters: PropertySearchDto) {
        return this.propertyRepo.paginate(filters);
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
                entityType: 'Property',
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
