import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '../../../core/auth/repositories/base.repository';
import { ConstructionMaterial } from '../entities/construction-material.entity';

@Injectable()
export class ConstructionMaterialRepository extends BaseRepository<ConstructionMaterial> {
    constructor(
        @InjectRepository(ConstructionMaterial)
        private readonly materialRepo: Repository<ConstructionMaterial>,
    ) {
        super(materialRepo);
    }

    async findByCode(materialCode: string): Promise<ConstructionMaterial | null> {
        return this.materialRepo.findOne({
            where: { materialCode },
        });
    }
}
