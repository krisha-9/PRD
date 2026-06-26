import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '../../../core/auth/repositories/base.repository';
import { ProcurementOrderItem } from '../entities/procurement-order-item.entity';

@Injectable()
export class ProcurementOrderItemRepository extends BaseRepository<ProcurementOrderItem> {
    constructor(
        @InjectRepository(ProcurementOrderItem)
        private readonly poItemRepo: Repository<ProcurementOrderItem>,
    ) {
        super(poItemRepo);
    }

    async findByOrderId(orderId: string): Promise<ProcurementOrderItem[]> {
        return this.poItemRepo.find({
            where: { orderId },
        });
    }
}
