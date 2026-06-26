import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuditEvent } from '../entities/audit-event.entity';
import { BaseRepository } from './base.repository';

@Injectable()
export class AuditEventRepository extends BaseRepository<AuditEvent> {
    constructor(
        @InjectRepository(AuditEvent)
        private readonly auditEventRepo: Repository<AuditEvent>,
    ) {
        super(auditEventRepo);
    }
}
