import { Injectable } from '@nestjs/common';
import { DataSource, SelectQueryBuilder } from 'typeorm';
import { BaseRepository } from '../../../core/auth/repositories/base.repository';
import { ContractorContract } from '../entities/contractor-contract.entity';
import { ContractStatus } from '../../finance/enums/contract-status.enum';
import { ContractSearchDto } from '../dto/contract-search.dto';

/**
 * Enterprise Repository for the ContractorContract entity.
 * Handles contract version lineages, search querying, and pagination.
 * 
 * Scalability Strategy:
 * - High frequency contract lookups can utilize Redis caching.
 * - Read replicas can handle read queries to reduce master db strain.
 * - Materialized views can be generated for monthly spend aggregations.
 */
@Injectable()
export class ContractRepository extends BaseRepository<ContractorContract> {
    constructor(private readonly dataSource: DataSource) {
        super(dataSource.getRepository(ContractorContract));
    }

    /**
     * Finds a contract by its unique contract number (ignoring soft-deleted rows).
     */
    async findByContractNumber(contractNumber: string): Promise<ContractorContract | null> {
        return this.repository.findOne({
            where: { contractNumber },
        });
    }

    /**
     * Returns all ACTIVE contracts, sorted by creation date descending.
     */
    async findActiveContracts(): Promise<ContractorContract[]> {
        return this.repository.find({
            where: { status: ContractStatus.ACTIVE },
            order: { createdAt: 'DESC' },
        });
    }

    /**
     * Returns all EXPIRED contracts.
     */
    async findExpiredContracts(): Promise<ContractorContract[]> {
        return this.repository.find({
            where: { status: ContractStatus.EXPIRED },
        });
    }

    /**
     * Returns contracts signed by a specific vendor.
     */
    async findContractsByVendor(vendorId: string): Promise<ContractorContract[]> {
        return this.repository.find({
            where: { vendorId },
            order: { createdAt: 'DESC' },
        });
    }

    /**
     * Returns contracts mapped to a specific project.
     */
    async findContractsByProject(projectId: string): Promise<ContractorContract[]> {
        return this.repository.find({
            where: { projectId },
        });
    }

    /**
     * Finds the latest version in a contract lineage tree.
     * Looks up by parentContractId and returns the record with the highest contractVersion.
     */
    async findLatestVersion(parentContractId: string): Promise<ContractorContract | null> {
        return this.repository.createQueryBuilder('contract')
            .where('(contract.parentContractId = :parentContractId OR contract.id = :parentContractId)', { parentContractId })
            .orderBy('contract.contractVersion', 'DESC')
            .getOne();
    }

    /**
     * Builds standard search QueryBuilder.
     */
    private createSearchQuery(filters: ContractSearchDto): SelectQueryBuilder<ContractorContract> {
        const qb = this.getQueryBuilder('contract');

        if (filters.vendorId) {
            qb.andWhere('contract.vendorId = :vendorId', { vendorId: filters.vendorId });
        }
        if (filters.projectId) {
            qb.andWhere('contract.projectId = :projectId', { projectId: filters.projectId });
        }
        if (filters.status) {
            qb.andWhere('contract.status = :status', { status: filters.status });
        }
        if (filters.contractNumber) {
            qb.andWhere('contract.contractNumber ILIKE :contractNumber', { contractNumber: `%${filters.contractNumber}%` });
        }
        if (filters.contractVersion) {
            qb.andWhere('contract.contractVersion = :contractVersion', { contractVersion: filters.contractVersion });
        }
        if (filters.createdBy) {
            qb.andWhere('contract.createdBy = :createdBy', { createdBy: filters.createdBy });
        }
        if (filters.createdFrom) {
            qb.andWhere('contract.createdAt >= :createdFrom', { createdFrom: new Date(filters.createdFrom) });
        }
        if (filters.createdTo) {
            qb.andWhere('contract.createdAt <= :createdTo', { createdTo: new Date(filters.createdTo) });
        }

        if (filters.search) {
            qb.andWhere(
                '(contract.contractNumber ILIKE :search OR contract.paymentTerms ILIKE :search OR contract.remarks ILIKE :search)',
                { search: `%${filters.search}%` }
            );
        }

        return qb;
    }

    /**
     * Executes filters and retrieves matching contract lists.
     */
    async search(filters: ContractSearchDto): Promise<ContractorContract[]> {
        const qb = this.createSearchQuery(filters);

        const sortBy = filters.sortBy ?? 'createdAt';
        const sortOrder = filters.sortOrder ?? 'DESC';
        qb.orderBy(`contract.${sortBy}`, sortOrder);

        return qb.getMany();
    }

    /**
     * Paginated search for UI tables.
     */
    async paginate(filters: ContractSearchDto): Promise<{ data: ContractorContract[]; total: number; page: number; limit: number }> {
        const qb = this.createSearchQuery(filters);
        const page = filters.page ?? 1;
        const limit = filters.limit ?? 20;
        const skip = (page - 1) * limit;

        const sortBy = filters.sortBy ?? 'createdAt';
        const sortOrder = filters.sortOrder ?? 'DESC';
        qb.orderBy(`contract.${sortBy}`, sortOrder);

        qb.skip(skip).take(limit);

        const [items, total] = await qb.getManyAndCount();
        return {
            data: items,
            total,
            page,
            limit
        };
    }
}
