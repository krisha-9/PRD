import { Injectable } from '@nestjs/common';
import { DataSource, SelectQueryBuilder } from 'typeorm';
import { BaseRepository } from '../../../core/auth/repositories/base.repository';
import { ApprovalRule } from '../entities/approval-rule.entity';
import { ApprovalRuleSearchDto } from '../dto/approval-rule-search.dto';

/**
 * Enterprise Repository for the ApprovalRule entity.
 * Drives dynamic resolver logic, paginated searches, and rule filtering.
 * 
 * Scalability Strategy:
 * - Approval rules are changed infrequently; thus, they should be cached in Redis with an eviction plan.
 * - Read replicas can scale lookups in high-throughput environments.
 */
@Injectable()
export class ApprovalRuleRepository extends BaseRepository<ApprovalRule> {
    constructor(private readonly dataSource: DataSource) {
        super(dataSource.getRepository(ApprovalRule));
    }

    /**
     * Resolves the most appropriate approval rule matching the target criteria.
     * Evaluates ranges, exact filters, emergency levels, and selects the narrowest scope.
     */
    async findMatchingRule(
        amount: number,
        department?: string,
        vendorCategory?: string,
        projectType?: string,
        emergencyFlag?: boolean,
    ): Promise<ApprovalRule | null> {
        const qb = this.repository.createQueryBuilder('rule')
            .where('rule.isActive = :isActive', { isActive: true })
            .andWhere(':amount BETWEEN rule.minAmount AND rule.maxAmount', { amount })
            .andWhere('rule.deletedAt IS NULL');

        if (department) {
            qb.andWhere('(rule.department IS NULL OR rule.department = :department)', { department });
        } else {
            qb.andWhere('rule.department IS NULL');
        }

        if (vendorCategory) {
            qb.andWhere('(rule.vendorCategory IS NULL OR rule.vendorCategory = :vendorCategory)', { vendorCategory });
        } else {
            qb.andWhere('rule.vendorCategory IS NULL');
        }

        if (projectType) {
            qb.andWhere('(rule.projectType IS NULL OR rule.projectType = :projectType)', { projectType });
        } else {
            qb.andWhere('rule.projectType IS NULL');
        }

        if (emergencyFlag !== undefined) {
            qb.andWhere('rule.emergencyFlag = :emergencyFlag', { emergencyFlag });
        }

        // Specific match bubbles up, then emergency flag, then narrowest scope range, then stable sorting
        qb.addSelect('CASE WHEN rule.department IS NOT NULL THEN 1 ELSE 0 END', 'dept_match')
            .addSelect('CASE WHEN rule.vendorCategory IS NOT NULL THEN 1 ELSE 0 END', 'cat_match')
            .addSelect('CASE WHEN rule.projectType IS NOT NULL THEN 1 ELSE 0 END', 'proj_match')
            .addSelect('CASE WHEN rule.emergencyFlag = true THEN 1 ELSE 0 END', 'emergency_match')
            .addSelect('(rule.maxAmount - rule.minAmount)', 'range_width')
            .orderBy('dept_match', 'DESC')
            .addOrderBy('cat_match', 'DESC')
            .addOrderBy('proj_match', 'DESC')
            .addOrderBy('emergency_match', 'DESC')
            .addOrderBy('range_width', 'ASC')
            .addOrderBy('rule.id', 'ASC');

        return qb.getOne();
    }

    /**
     * Returns active emergency approval rules.
     */
    async findEmergencyRules(): Promise<ApprovalRule[]> {
        return this.repository.find({
            where: { emergencyFlag: true, isActive: true },
        });
    }

    /**
     * Returns rules assigned to a specific approver role.
     */
    async findByApproverRole(approverRole: string): Promise<ApprovalRule[]> {
        return this.repository.find({
            where: { approverRole },
        });
    }

    /**
     * Builds standard search QueryBuilder.
     */
    private createSearchQuery(filters: ApprovalRuleSearchDto): SelectQueryBuilder<ApprovalRule> {
        const qb = this.getQueryBuilder('rule');

        if (filters.department) {
            qb.andWhere('rule.department = :department', { department: filters.department });
        }
        if (filters.vendorCategory) {
            qb.andWhere('rule.vendorCategory = :vendorCategory', { vendorCategory: filters.vendorCategory });
        }
        if (filters.projectType) {
            qb.andWhere('rule.projectType = :projectType', { projectType: filters.projectType });
        }
        if (filters.approverRole) {
            qb.andWhere('rule.approverRole = :approverRole', { approverRole: filters.approverRole });
        }
        if (filters.emergencyFlag !== undefined && filters.emergencyFlag !== null) {
            qb.andWhere('rule.emergencyFlag = :emergencyFlag', { emergencyFlag: filters.emergencyFlag });
        }
        if (filters.minimumAmount !== undefined && filters.minimumAmount !== null) {
            qb.andWhere('rule.minAmount >= :minAmount', { minAmount: filters.minimumAmount });
        }
        if (filters.maximumAmount !== undefined && filters.maximumAmount !== null) {
            qb.andWhere('rule.maxAmount <= :maxAmount', { maxAmount: filters.maximumAmount });
        }

        if (filters.search) {
            qb.andWhere(
                '(rule.department ILIKE :search OR rule.vendorCategory ILIKE :search OR rule.projectType ILIKE :search OR rule.approverRole ILIKE :search)',
                { search: `%${filters.search}%` }
            );
        }

        return qb;
    }

    /**
     * Executes filters and retrieves matching rules.
     */
    async search(filters: ApprovalRuleSearchDto): Promise<ApprovalRule[]> {
        const qb = this.createSearchQuery(filters);

        const sortBy = filters.sortBy ?? 'createdAt';
        const sortOrder = filters.sortOrder ?? 'DESC';
        qb.orderBy(`rule.${sortBy}`, sortOrder);

        return qb.getMany();
    }

    /**
     * Paginated search for configuration tables.
     */
    async paginate(filters: ApprovalRuleSearchDto): Promise<{ data: ApprovalRule[]; total: number; page: number; limit: number }> {
        const qb = this.createSearchQuery(filters);
        const page = filters.page ?? 1;
        const limit = filters.limit ?? 20;
        const skip = (page - 1) * limit;

        const sortBy = filters.sortBy ?? 'createdAt';
        const sortOrder = filters.sortOrder ?? 'DESC';
        qb.orderBy(`rule.${sortBy}`, sortOrder);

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
