import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { BaseRepository } from '../../../core/auth/repositories/base.repository';
import { WorkOrderItem } from '../entities/work-order-item.entity';

@Injectable()
export class WorkOrderItemRepository extends BaseRepository<WorkOrderItem> {
    constructor(private readonly dataSource: DataSource) {
        super(dataSource.getRepository(WorkOrderItem));
    }
}
