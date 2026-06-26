import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '../../../core/auth/repositories/base.repository';
import { ProcurementReceipt } from '../entities/procurement-receipt.entity';

@Injectable()
export class ProcurementReceiptRepository extends BaseRepository<ProcurementReceipt> {
    constructor(
        @InjectRepository(ProcurementReceipt)
        private readonly receiptRepo: Repository<ProcurementReceipt>,
    ) {
        super(receiptRepo);
    }

    async findByOrderId(orderId: string): Promise<ProcurementReceipt[]> {
        return this.receiptRepo.find({
            where: { orderId },
            order: { receivedDate: 'DESC' },
        });
    }
}
