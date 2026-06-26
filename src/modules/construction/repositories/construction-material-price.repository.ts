import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '../../../core/auth/repositories/base.repository';
import { ConstructionMaterialPrice } from '../entities/construction-material-price.entity';

@Injectable()
export class ConstructionMaterialPriceRepository extends BaseRepository<ConstructionMaterialPrice> {
    constructor(
        @InjectRepository(ConstructionMaterialPrice)
        private readonly materialPriceRepo: Repository<ConstructionMaterialPrice>,
    ) {
        super(materialPriceRepo);
    }

    async findLatestPrice(materialId: string, vendorId: string, beforeDate: Date = new Date()): Promise<number | null> {
        const record = await this.materialPriceRepo.createQueryBuilder('p')
            .where('p.materialId = :materialId', { materialId })
            .andWhere('p.vendorId = :vendorId', { vendorId })
            .andWhere('p.effectiveDate <= :beforeDate', { beforeDate })
            .orderBy('p.effectiveDate', 'DESC')
            .getOne();
        return record ? record.unitPrice : null;
    }
}
