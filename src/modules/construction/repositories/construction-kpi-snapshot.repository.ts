import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '../../../core/auth/repositories/base.repository';
import { ConstructionKpiSnapshot } from '../entities/construction-kpi-snapshot.entity';

@Injectable()
export class ConstructionKpiSnapshotRepository extends BaseRepository<ConstructionKpiSnapshot> {
    constructor(
        @InjectRepository(ConstructionKpiSnapshot)
        private readonly kpiRepo: Repository<ConstructionKpiSnapshot>,
    ) {
        super(kpiRepo);
    }

    async findLatestSnapshot(projectId: string): Promise<ConstructionKpiSnapshot | null> {
        return this.kpiRepo.findOne({
            where: { projectId },
            order: { snapshotDate: 'DESC' },
        });
    }

    async findHistory(projectId: string, limit: number = 30): Promise<ConstructionKpiSnapshot[]> {
        return this.kpiRepo.find({
            where: { projectId },
            order: { snapshotDate: 'DESC' },
            take: limit,
        });
    }
}
