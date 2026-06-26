import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { ContractorContract } from '../entities/contractor-contract.entity';
import { ContractRepository } from '../repositories/contract.repository';
import { Vendor } from '../../finance/entities/vendor.entity';
import { VendorRepository } from '../repositories/vendor.repository';
import { ApprovalRule } from '../entities/approval-rule.entity';
import { ApprovalRuleRepository } from '../repositories/approval-rule.repository';
import { ContractorAuditRecord } from '../entities/contractor-audit-record.entity';
import { ContractorAuditRecordRepository } from '../repositories/contractor-audit-record.repository';
import { AuditEventRepository } from '../../../core/auth/repositories/audit-event.repository';
import { ContractorEventPublisher } from './contractor-event.publisher';
import { ContractStatus } from '../../finance/enums/contract-status.enum';
import { VendorStatus } from '../../finance/enums/vendor-status.enum';
import { ComplianceStatus } from '../../finance/enums/compliance-status.enum';
import { CreateContractDto } from '../dto/create-contract.dto';
import { UpdateContractDto } from '../dto/update-contract.dto';
import { ContractSearchDto } from '../dto/contract-search.dto';
import { UserRole } from '../../../core/auth/entities/user-role.entity';
import { Role } from '../../../core/auth/entities/role.entity';

/**
 * Enterprise Service governing the ContractorContract lifecycle,
 * including immutable versioning trees, validation limits, state machine transitions,
 * role-based approval rule lookups, and audit trails.
 */
@Injectable()
export class ContractsService {
    constructor(
        private readonly contractRepo: ContractRepository,
        private readonly vendorRepo: VendorRepository,
        private readonly approvalRuleRepo: ApprovalRuleRepository,
        private readonly auditRecordRepo: ContractorAuditRecordRepository,
        private readonly auditEventRepo: AuditEventRepository,
        private readonly eventPublisher: ContractorEventPublisher,
        private readonly dataSource: DataSource,
    ) {}

    /**
     * Initializes postgres sequence on module boot.
     */
    async onModuleInit() {
        try {
            await this.dataSource.query(
                `CREATE SEQUENCE IF NOT EXISTS contract_number_seq START WITH 1 INCREMENT BY 1;`
            );
        } catch (err) {
            // Ignore if sequence exists
        }
    }

    /**
     * State transition validation helper.
     */
    private validateStateTransition(current: ContractStatus, target: ContractStatus) {
        const allowed: Record<ContractStatus, ContractStatus[]> = {
            [ContractStatus.DRAFT]: [ContractStatus.UNDER_REVIEW, ContractStatus.APPROVED],
            [ContractStatus.UNDER_REVIEW]: [ContractStatus.APPROVED],
            [ContractStatus.APPROVED]: [ContractStatus.ACTIVE, ContractStatus.ARCHIVED],
            [ContractStatus.ACTIVE]: [ContractStatus.COMPLETED, ContractStatus.TERMINATED, ContractStatus.EXPIRED, ContractStatus.ARCHIVED],
            [ContractStatus.COMPLETED]: [ContractStatus.ARCHIVED],
            [ContractStatus.TERMINATED]: [],
            [ContractStatus.EXPIRED]: [],
            [ContractStatus.ARCHIVED]: [],
        };
        const transitions = allowed[current] || [];
        if (!transitions.includes(target)) {
            throw new BadRequestException(`Invalid contract status transition from ${current} to ${target}`);
        }
    }

    /**
     * Creates a new draft ContractorContract.
     */
    async createContract(
        dto: CreateContractDto,
        userId: string,
        ipAddress?: string,
        userAgent?: string,
    ): Promise<ContractorContract> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();
        const correlationId = uuidv4();

        try {
            // Check Vendor
            const vendor = await queryRunner.manager.findOne(Vendor, { where: { id: dto.vendorId } });
            if (!vendor) throw new NotFoundException(`Vendor with ID ${dto.vendorId} not found`);

            if (vendor.VendorStatus !== VendorStatus.ACTIVE) {
                throw new BadRequestException(`Vendor is in status ${vendor.VendorStatus}. Must be ACTIVE.`);
            }

            if (
                vendor.ComplianceStatus !== ComplianceStatus.COMPLIANT &&
                vendor.ComplianceStatus !== ComplianceStatus.EXPIRING
            ) {
                throw new BadRequestException(`Vendor compliance status is ${vendor.ComplianceStatus}. Must be COMPLIANT or EXPIRING.`);
            }

            // Generate Number
            const seqResult = await queryRunner.manager.query(`SELECT nextval('contract_number_seq') as val;`);
            const seqVal = parseInt(seqResult[0].val, 10);
            const year = new Date().getFullYear();
            const contractNumber = `CON-${year}-${seqVal.toString().padStart(6, '0')}`;

            const contract = new ContractorContract();
            contract.contractNumber = contractNumber;
            contract.contractVersion = 1;
            contract.vendorId = dto.vendorId;
            contract.projectId = dto.projectId;
            contract.contractValue = dto.contractValue;
            contract.retentionPercentage = dto.retentionPercentage;
            contract.retentionAmount = parseFloat(((dto.contractValue * dto.retentionPercentage) / 100).toFixed(2));
            contract.releasedRetention = 0;
            contract.pendingRetention = contract.retentionAmount;
            contract.paymentTerms = dto.paymentTerms;
            contract.startDate = new Date(dto.startDate);
            contract.endDate = new Date(dto.endDate);
            contract.digitalSignatureId = dto.digitalSignatureId || null;
            contract.status = ContractStatus.DRAFT;
            contract.createdBy = userId;

            const saved = await queryRunner.manager.save(ContractorContract, contract);

            await this.logAuditRecord(
                queryRunner.manager,
                correlationId,
                saved.id,
                'ContractorContract',
                'CONTRACT_CREATED',
                null,
                saved,
                userId,
                ipAddress,
                userAgent
            );

            this.eventPublisher.publish({
                eventId: uuidv4(),
                correlationId,
                entityType: 'ContractorContract',
                entityId: saved.id,
                vendorId: saved.vendorId,
                contractId: saved.id,
                userId,
                eventName: 'ContractCreatedEvent',
                metadata: {
                    contractNumber: saved.contractNumber,
                    contractValue: saved.contractValue,
                },
            });

            await queryRunner.commitTransaction();
            return saved;
        } catch (err) {
            await queryRunner.rollbackTransaction();
            throw err;
        } finally {
            await queryRunner.release();
        }
    }

    /**
     * Updates/versions a contract transactionally.
     * APPROVED/ACTIVE contracts trigger Version N+1 logic.
     */
    async updateContract(
        id: string,
        dto: UpdateContractDto,
        userId: string,
        ipAddress?: string,
        userAgent?: string,
    ): Promise<ContractorContract> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();
        const correlationId = uuidv4();

        try {
            const original = await queryRunner.manager.findOne(ContractorContract, { where: { id } });
            if (!original) throw new NotFoundException(`Contract with ID ${id} not found`);

            const beforeState = JSON.parse(JSON.stringify(original));

            if (original.status === ContractStatus.APPROVED || original.status === ContractStatus.ACTIVE) {
                // SPAWN NEW VERSION
                const nextVersion = original.contractVersion + 1;
                const originalNumber = original.contractNumber;
                const archivedNumber = `${originalNumber}-V${original.contractVersion}`;

                // Archive original contract row
                original.status = ContractStatus.ARCHIVED;
                original.contractNumber = archivedNumber;
                original.updatedBy = userId;
                await queryRunner.manager.save(ContractorContract, original);

                await this.logAuditRecord(
                    queryRunner.manager,
                    correlationId,
                    original.id,
                    'ContractorContract',
                    'CONTRACT_ARCHIVED',
                    beforeState,
                    original,
                    userId,
                    ipAddress,
                    userAgent
                );

                // Create N+1 row
                const contract = new ContractorContract();
                contract.contractNumber = originalNumber; // New active inherits original number
                contract.parentContractId = original.parentContractId || original.id;
                contract.contractVersion = nextVersion;
                contract.vendorId = dto.vendorId || original.vendorId;
                contract.projectId = dto.projectId || original.projectId;
                contract.contractValue = dto.contractValue !== undefined ? dto.contractValue : original.contractValue;
                contract.retentionPercentage = dto.retentionPercentage !== undefined ? dto.retentionPercentage : original.retentionPercentage;
                contract.retentionAmount = parseFloat(((contract.contractValue * contract.retentionPercentage) / 100).toFixed(2));
                contract.releasedRetention = original.releasedRetention;
                contract.pendingRetention = parseFloat((contract.retentionAmount - contract.releasedRetention).toFixed(2));
                contract.paymentTerms = dto.paymentTerms || original.paymentTerms;
                contract.startDate = dto.startDate ? new Date(dto.startDate) : original.startDate;
                contract.endDate = dto.endDate ? new Date(dto.endDate) : original.endDate;
                contract.digitalSignatureId = dto.digitalSignatureId !== undefined ? dto.digitalSignatureId : original.digitalSignatureId;
                contract.status = ContractStatus.DRAFT; // Sibling resets to draft
                contract.createdBy = userId;

                const savedNew = await queryRunner.manager.save(ContractorContract, contract);

                await this.logAuditRecord(
                    queryRunner.manager,
                    correlationId,
                    savedNew.id,
                    'ContractorContract',
                    'CONTRACT_VERSION_CREATED',
                    null,
                    savedNew,
                    userId,
                    ipAddress,
                    userAgent
                );

                this.eventPublisher.publish({
                    eventId: uuidv4(),
                    correlationId,
                    entityType: 'ContractorContract',
                    entityId: savedNew.id,
                    vendorId: savedNew.vendorId,
                    contractId: savedNew.id,
                    userId,
                    eventName: 'ContractVersionCreatedEvent',
                    metadata: {
                        contractNumber: savedNew.contractNumber,
                        contractVersion: savedNew.contractVersion,
                        parentContractId: contract.parentContractId,
                    },
                });

                await queryRunner.commitTransaction();
                return savedNew;
            } else {
                // IN-PLACE DRAFT UPDATE
                if (dto.vendorId) {
                    const vendor = await queryRunner.manager.findOne(Vendor, { where: { id: dto.vendorId } });
                    if (!vendor) throw new NotFoundException(`Vendor with ID ${dto.vendorId} not found`);
                    original.vendorId = dto.vendorId;
                }
                if (dto.projectId) original.projectId = dto.projectId;
                if (dto.contractValue !== undefined) original.contractValue = dto.contractValue;
                if (dto.retentionPercentage !== undefined) original.retentionPercentage = dto.retentionPercentage;
                original.retentionAmount = parseFloat(((original.contractValue * original.retentionPercentage) / 100).toFixed(2));
                original.pendingRetention = parseFloat((original.retentionAmount - original.releasedRetention).toFixed(2));
                if (dto.paymentTerms) original.paymentTerms = dto.paymentTerms;
                if (dto.startDate) original.startDate = new Date(dto.startDate);
                if (dto.endDate) original.endDate = new Date(dto.endDate);
                if (dto.digitalSignatureId !== undefined) original.digitalSignatureId = dto.digitalSignatureId;
                original.updatedBy = userId;

                const saved = await queryRunner.manager.save(ContractorContract, original);

                await this.logAuditRecord(
                    queryRunner.manager,
                    correlationId,
                    saved.id,
                    'ContractorContract',
                    'CONTRACT_UPDATED',
                    beforeState,
                    saved,
                    userId,
                    ipAddress,
                    userAgent
                );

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

    /**
     * Approves a contract checking resolved ApprovalRules against the caller's database roles.
     */
    async approveContract(
        contractId: string,
        userId: string,
        ipAddress?: string,
        userAgent?: string,
    ): Promise<ContractorContract> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();
        const correlationId = uuidv4();

        try {
            const contract = await queryRunner.manager.findOne(ContractorContract, { where: { id: contractId } });
            if (!contract) throw new NotFoundException(`Contract with ID ${contractId} not found`);

            this.validateStateTransition(contract.status, ContractStatus.APPROVED);

            // Fetch vendor category for approval rule matching
            const vendor = await queryRunner.manager.findOne(Vendor, { where: { id: contract.vendorId } });
            const vendorCategory = vendor?.PAN ? 'CIVIL' : 'OTHER'; // Default categorizations fallback

            // Resolve Approval Rule
            const rule = await this.approvalRuleRepo.findMatchingRule(
                contract.contractValue,
                undefined, // department
                vendorCategory,
                undefined, // projectType
                false // emergency
            );

            if (!rule) {
                throw new BadRequestException(`No approval rule resolved for value ${contract.contractValue}`);
            }

            // Verify User Roles
            const rolesResult = await queryRunner.manager.createQueryBuilder(UserRole, 'ur')
                .innerJoin(Role, 'role', 'ur.roleId = role.id')
                .select('role.code', 'code')
                .where('ur.userId = :userId', { userId })
                .getRawMany();
            const userRoles = rolesResult.map((r) => r.code);

            if (!userRoles.includes(rule.approverRole) && !userRoles.includes('ADMIN') && !userRoles.includes('SUPER_ADMIN')) {
                throw new BadRequestException(`Approver role mismatch. Required: ${rule.approverRole}`);
            }

            const beforeState = JSON.parse(JSON.stringify(contract));
            contract.status = ContractStatus.APPROVED;
            contract.approvedBy = userId;
            contract.signedAt = new Date();
            contract.updatedBy = userId;

            const saved = await queryRunner.manager.save(ContractorContract, contract);

            await this.logAuditRecord(
                queryRunner.manager,
                correlationId,
                saved.id,
                'ContractorContract',
                'CONTRACT_APPROVED',
                beforeState,
                saved,
                userId,
                ipAddress,
                userAgent
            );

            this.eventPublisher.publish({
                eventId: uuidv4(),
                correlationId,
                entityType: 'ContractorContract',
                entityId: saved.id,
                vendorId: saved.vendorId,
                contractId: saved.id,
                userId,
                eventName: 'ContractApprovedEvent',
                metadata: {
                    contractNumber: saved.contractNumber,
                    approvedBy: userId,
                },
            });

            await queryRunner.commitTransaction();
            return saved;
        } catch (err) {
            await queryRunner.rollbackTransaction();
            throw err;
        } finally {
            await queryRunner.release();
        }
    }

    /**
     * Activates an APPROVED contract.
     */
    async activateContract(
        contractId: string,
        userId: string,
        ipAddress?: string,
        userAgent?: string,
    ): Promise<ContractorContract> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();
        const correlationId = uuidv4();

        try {
            const contract = await queryRunner.manager.findOne(ContractorContract, { where: { id: contractId } });
            if (!contract) throw new NotFoundException(`Contract with ID ${contractId} not found`);

            this.validateStateTransition(contract.status, ContractStatus.ACTIVE);

            const beforeState = JSON.parse(JSON.stringify(contract));
            contract.status = ContractStatus.ACTIVE;
            contract.updatedBy = userId;

            const saved = await queryRunner.manager.save(ContractorContract, contract);

            await this.logAuditRecord(
                queryRunner.manager,
                correlationId,
                saved.id,
                'ContractorContract',
                'CONTRACT_ACTIVATED',
                beforeState,
                saved,
                userId,
                ipAddress,
                userAgent
            );

            this.eventPublisher.publish({
                eventId: uuidv4(),
                correlationId,
                entityType: 'ContractorContract',
                entityId: saved.id,
                vendorId: saved.vendorId,
                contractId: saved.id,
                userId,
                eventName: 'ContractActivatedEvent',
                metadata: {
                    contractNumber: saved.contractNumber,
                },
            });

            await queryRunner.commitTransaction();
            return saved;
        } catch (err) {
            await queryRunner.rollbackTransaction();
            throw err;
        } finally {
            await queryRunner.release();
        }
    }

    /**
     * Terminates an ACTIVE contract.
     */
    async terminateContract(
        contractId: string,
        userId: string,
        ipAddress?: string,
        userAgent?: string,
    ): Promise<ContractorContract> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();
        const correlationId = uuidv4();

        try {
            const contract = await queryRunner.manager.findOne(ContractorContract, { where: { id: contractId } });
            if (!contract) throw new NotFoundException(`Contract with ID ${contractId} not found`);

            this.validateStateTransition(contract.status, ContractStatus.TERMINATED);

            const beforeState = JSON.parse(JSON.stringify(contract));
            contract.status = ContractStatus.TERMINATED;
            contract.updatedBy = userId;

            const saved = await queryRunner.manager.save(ContractorContract, contract);

            await this.logAuditRecord(
                queryRunner.manager,
                correlationId,
                saved.id,
                'ContractorContract',
                'CONTRACT_TERMINATED',
                beforeState,
                saved,
                userId,
                ipAddress,
                userAgent
            );

            this.eventPublisher.publish({
                eventId: uuidv4(),
                correlationId,
                entityType: 'ContractorContract',
                entityId: saved.id,
                vendorId: saved.vendorId,
                contractId: saved.id,
                userId,
                eventName: 'ContractTerminatedEvent',
                metadata: {
                    contractNumber: saved.contractNumber,
                },
            });

            await queryRunner.commitTransaction();
            return saved;
        } catch (err) {
            await queryRunner.rollbackTransaction();
            throw err;
        } finally {
            await queryRunner.release();
        }
    }

    /**
     * Renews an existing contract, spawning Version N+1.
     */
    async renewContract(
        contractId: string,
        dto: { startDate: string; endDate: string; contractValue: number },
        userId: string,
        ipAddress?: string,
        userAgent?: string,
    ): Promise<ContractorContract> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();
        const correlationId = uuidv4();

        try {
            const original = await queryRunner.manager.findOne(ContractorContract, { where: { id: contractId } });
            if (!original) throw new NotFoundException(`Contract with ID ${contractId} not found`);

            this.validateStateTransition(original.status, ContractStatus.ARCHIVED);

            const beforeState = JSON.parse(JSON.stringify(original));
            const originalNumber = original.contractNumber;
            const archivedNumber = `${originalNumber}-V${original.contractVersion}`;

            // Archive original contract row
            original.status = ContractStatus.ARCHIVED;
            original.contractNumber = archivedNumber;
            original.updatedBy = userId;
            await queryRunner.manager.save(ContractorContract, original);

            await this.logAuditRecord(
                queryRunner.manager,
                correlationId,
                original.id,
                'ContractorContract',
                'CONTRACT_ARCHIVED',
                beforeState,
                original,
                userId,
                ipAddress,
                userAgent
            );

            // Spawn renewed row
            const renewed = new ContractorContract();
            renewed.contractNumber = originalNumber;
            renewed.parentContractId = original.parentContractId || original.id;
            renewed.contractVersion = original.contractVersion + 1;
            renewed.vendorId = original.vendorId;
            renewed.projectId = original.projectId;
            renewed.contractValue = dto.contractValue;
            renewed.retentionPercentage = original.retentionPercentage;
            renewed.retentionAmount = parseFloat(((dto.contractValue * original.retentionPercentage) / 100).toFixed(2));
            renewed.releasedRetention = 0;
            renewed.pendingRetention = renewed.retentionAmount;
            renewed.paymentTerms = original.paymentTerms;
            renewed.startDate = new Date(dto.startDate);
            renewed.endDate = new Date(dto.endDate);
            renewed.status = ContractStatus.DRAFT;
            renewed.createdBy = userId;

            const savedNew = await queryRunner.manager.save(ContractorContract, renewed);

            await this.logAuditRecord(
                queryRunner.manager,
                correlationId,
                savedNew.id,
                'ContractorContract',
                'CONTRACT_RENEWED',
                null,
                savedNew,
                userId,
                ipAddress,
                userAgent
            );

            this.eventPublisher.publish({
                eventId: uuidv4(),
                correlationId,
                entityType: 'ContractorContract',
                entityId: savedNew.id,
                vendorId: savedNew.vendorId,
                contractId: savedNew.id,
                userId,
                eventName: 'ContractRenewedEvent',
                metadata: {
                    contractNumber: savedNew.contractNumber,
                    contractVersion: savedNew.contractVersion,
                    contractValue: savedNew.contractValue,
                },
            });

            await queryRunner.commitTransaction();
            return savedNew;
        } catch (err) {
            await queryRunner.rollbackTransaction();
            throw err;
        } finally {
            await queryRunner.release();
        }
    }

    /**
     * Daily Scheduled job trigger to expire ACTIVE contracts whose endDate has passed.
     */
    async expireContracts(): Promise<void> {
        const today = new Date();
        const activeContracts = await this.contractRepo.findActiveContracts();
        const expiredList = activeContracts.filter((c) => new Date(c.endDate) < today);

        for (const c of expiredList) {
            const correlationId = uuidv4();
            const beforeState = JSON.parse(JSON.stringify(c));
            c.status = ContractStatus.EXPIRED;

            await this.contractRepo.save(c);

            // Logging Audit Record directly via default manager
            await this.logAuditRecord(
                this.dataSource.manager,
                correlationId,
                c.id,
                'ContractorContract',
                'CONTRACT_EXPIRED',
                beforeState,
                c,
                'SYSTEM_JOB'
            );

            this.eventPublisher.publish({
                eventId: uuidv4(),
                correlationId,
                entityType: 'ContractorContract',
                entityId: c.id,
                vendorId: c.vendorId,
                contractId: c.id,
                eventName: 'ContractExpiredEvent',
                metadata: {
                    contractNumber: c.contractNumber,
                },
            });
        }
    }

    async findContract(id: string): Promise<ContractorContract> {
        const contract = await this.contractRepo.findById(id);
        if (!contract) throw new NotFoundException(`Contract with ID ${id} not found`);
        return contract;
    }

    async search(filters: ContractSearchDto): Promise<ContractorContract[]> {
        return this.contractRepo.search(filters);
    }

    async paginate(filters: ContractSearchDto) {
        return this.contractRepo.paginate(filters);
    }

    async findByContractNumber(contractNumber: string): Promise<ContractorContract> {
        const contract = await this.contractRepo.findByContractNumber(contractNumber);
        if (!contract) {
            throw new NotFoundException(`Contract with number ${contractNumber} not found`);
        }
        return contract;
    }

    async findByVendor(vendorId: string): Promise<ContractorContract[]> {
        return this.contractRepo.findContractsByVendor(vendorId);
    }

    async findByProject(projectId: string): Promise<ContractorContract[]> {
        return this.contractRepo.findContractsByProject(projectId);
    }

    async deleteContract(id: string, userId: string): Promise<void> {
        const contract = await this.contractRepo.findById(id);
        if (!contract) throw new NotFoundException(`Contract with ID ${id} not found`);

        if (contract.status !== ContractStatus.DRAFT) {
            throw new BadRequestException('Only draft contracts can be deleted');
        }

        await this.contractRepo.softDelete(id);

        const correlationId = uuidv4();
        await this.logAuditRecord(
            this.dataSource.manager,
            correlationId,
            id,
            'ContractorContract',
            'CONTRACT_DELETED',
            contract,
            null,
            userId
        );

        this.eventPublisher.publish({
            eventId: uuidv4(),
            correlationId,
            entityType: 'ContractorContract',
            entityId: id,
            vendorId: contract.vendorId,
            contractId: id,
            eventName: 'ContractDeletedEvent',
            metadata: {
                contractNumber: contract.contractNumber,
            },
        });
    }

    /**
     * Internal audit logs append-only helper.
     */
    private async logAuditRecord(
        manager: EntityManager,
        correlationId: string,
        entityId: string,
        entityType: string,
        action: string,
        beforeState: any,
        afterState: any,
        userId: string,
        ipAddress?: string,
        userAgent?: string
    ) {
        const record = new ContractorAuditRecord();
        record.correlationId = correlationId;
        record.entityId = entityId;
        record.entityType = entityType;
        record.contractId = entityId;
        record.vendorId = afterState?.vendorId || beforeState?.vendorId || null;
        record.projectId = afterState?.projectId || beforeState?.projectId || null;
        record.action = action;
        record.beforeState = beforeState ? JSON.parse(JSON.stringify(beforeState)) : null;
        record.afterState = afterState ? JSON.parse(JSON.stringify(afterState)) : null;
        record.userId = userId;
        record.ipAddress = ipAddress || null;
        record.userAgent = userAgent || null;
        await manager.save(ContractorAuditRecord, record);
    }
}
