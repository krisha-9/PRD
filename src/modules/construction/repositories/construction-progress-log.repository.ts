import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '../../../core/auth/repositories/base.repository';
import { ConstructionProgressLog } from '../entities/construction-progress-log.entity';

@Injectable()
export class ConstructionProgressLogRepository extends BaseRepository<ConstructionProgressLog> {
    constructor(
        @InjectRepository(ConstructionProgressLog)
        private readonly progressLogRepo: Repository<ConstructionProgressLog>,
    ) {
        super(progressLogRepo);
    }
}
