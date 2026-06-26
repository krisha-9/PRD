import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { BaseRepository } from '../../../core/auth/repositories/base.repository';
import { ContractorAuditRecord } from '../entities/contractor-audit-record.entity';

@Injectable()
export class ContractorAuditRecordRepository extends BaseRepository<ContractorAuditRecord> {
    constructor(private readonly dataSource: DataSource) {
        super(dataSource.getRepository(ContractorAuditRecord));
    }
}
