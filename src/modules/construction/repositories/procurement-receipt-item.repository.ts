import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '../../../core/auth/repositories/base.repository';
import { ProcurementReceiptItem } from '../entities/procurement-receipt-item.entity';

@Injectable()
export class ProcurementReceiptItemRepository extends BaseRepository<ProcurementReceiptItem> {
    constructor(
        @InjectRepository(ProcurementReceiptItem)
        private readonly receiptItemRepo: Repository<ProcurementReceiptItem>,
    ) {
        super(receiptItemRepo);
    }

    async findByReceiptId(receiptId: string): Promise<ProcurementReceiptItem[]> {
        return this.receiptItemRepo.find({
            where: { receiptId },
        });
    }

    async getReceivedQuantitiesForPO(orderId: string): Promise<{ orderItemId: string; totalReceived: number; totalRejected: number }[]> {
        const results = await this.receiptItemRepo.createQueryBuilder('ri')
            .innerJoin('procurement_receipts', 'r', 'ri.receiptId = r.id')
            .select('ri.orderItemId', 'orderItemId')
            .addSelect('SUM(ri.receivedQuantity)', 'totalReceived')
            .addSelect('SUM(ri.rejectedQuantity)', 'totalRejected')
            .where('r.orderId = :orderId', { orderId })
            .groupBy('ri.orderItemId')
            .getRawMany();

        return results.map(r => ({
            orderItemId: r.orderItemId,
            totalReceived: parseFloat(r.totalReceived || '0'),
            totalRejected: parseFloat(r.totalRejected || '0'),
        }));
    }
}
