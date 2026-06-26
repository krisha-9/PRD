import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '../../../core/auth/repositories/base.repository';
import { MaterialConsumption } from '../entities/material-consumption.entity';

@Injectable()
export class MaterialConsumptionRepository extends BaseRepository<MaterialConsumption> {
    constructor(
        @InjectRepository(MaterialConsumption)
        private readonly consumptionRepo: Repository<MaterialConsumption>,
    ) {
        super(consumptionRepo);
    }

    async getProjectConsumptionSum(projectId: string): Promise<{ materialId: string; totalConsumed: number }[]> {
        const results = await this.consumptionRepo.createQueryBuilder('c')
            .select('c.materialId', 'materialId')
            .addSelect('SUM(c.quantityConsumed)', 'totalConsumed')
            .where('c.projectId = :projectId', { projectId })
            .groupBy('c.materialId')
            .getRawMany();

        return results.map(r => ({
            materialId: r.materialId,
            totalConsumed: parseFloat(r.totalConsumed || '0'),
        }));
    }
}
