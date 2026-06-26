import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { BaseRepository } from '../../../core/auth/repositories/base.repository';
import { VendorStatusHistory } from '../entities/vendor-status-history.entity';

@Injectable()
export class VendorStatusHistoryRepository extends BaseRepository<VendorStatusHistory> {
    constructor(private readonly dataSource: DataSource) {
        super(dataSource.getRepository(VendorStatusHistory));
    }
}
