import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '../../../core/auth/repositories/base.repository';
import { ProcurementOrder } from '../entities/procurement-order.entity';

@Injectable()
export class ProcurementOrderRepository extends BaseRepository<ProcurementOrder> {
    constructor(
        @InjectRepository(ProcurementOrder)
        private readonly poRepo: Repository<ProcurementOrder>,
    ) {
        super(poRepo);
    }

    async findByOrderNumber(orderNumber: string): Promise<ProcurementOrder | null> {
        return this.poRepo.findOne({
            where: { orderNumber },
        });
    }

    async findVersions(rootPoId: string): Promise<ProcurementOrder[]> {
        return this.poRepo.find({
            where: [{ id: rootPoId }, { parentOrderId: rootPoId }],
            order: { orderVersion: 'ASC' },
        });
    }
}
