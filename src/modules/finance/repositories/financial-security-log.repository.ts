import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '../../../core/auth/repositories/base.repository';
import { FinancialSecurityLog } from '../entities/financial-security-log.entity';

@Injectable()
export class FinancialSecurityLogRepository extends BaseRepository<FinancialSecurityLog> {
    constructor(
        @InjectRepository(FinancialSecurityLog)
        private readonly logRepo: Repository<FinancialSecurityLog>,
    ) {
        super(logRepo);
    }
}
