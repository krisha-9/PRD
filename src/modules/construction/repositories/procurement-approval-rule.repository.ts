import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '../../../core/auth/repositories/base.repository';
import { ProcurementApprovalRule } from '../entities/procurement-approval-rule.entity';

@Injectable()
export class ProcurementApprovalRuleRepository extends BaseRepository<ProcurementApprovalRule> {
    constructor(
        @InjectRepository(ProcurementApprovalRule)
        private readonly ruleRepo: Repository<ProcurementApprovalRule>,
    ) {
        super(ruleRepo);
    }

    async findActiveRules(): Promise<ProcurementApprovalRule[]> {
        return this.ruleRepo.find({
            where: { active: true },
            order: { minimumAmount: 'ASC', approvalLevel: 'ASC' },
        });
    }

    async findRuleForAmount(amount: number): Promise<ProcurementApprovalRule[]> {
        return this.ruleRepo.createQueryBuilder('r')
            .where('r.active = true')
            .andWhere('r.minimumAmount <= :amount', { amount })
            .andWhere('r.maximumAmount >= :amount', { amount })
            .orderBy('r.approvalLevel', 'ASC')
            .getMany();
    }
}
