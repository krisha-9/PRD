import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '../../../core/auth/repositories/base.repository';
import { CustomerDocument } from '../entities/customer-document.entity';

@Injectable()
export class CustomerDocumentRepository extends BaseRepository<CustomerDocument> {
    constructor(
        @InjectRepository(CustomerDocument)
        private readonly documentRepo: Repository<CustomerDocument>,
    ) {
        super(documentRepo);
    }

    async findLatestDocument(customerId: string, documentType: any): Promise<CustomerDocument | null> {
        return this.documentRepo.findOne({
            where: { customerId, documentType },
            order: { version: 'DESC' },
        });
    }

    private buildSearchQuery(filters: any) {
        const qb = this.getQueryBuilder('doc');

        if (filters.customerId) {
            qb.andWhere('doc.customerId = :customerId', { customerId: filters.customerId });
        }
        if (filters.bookingId) {
            qb.andWhere('doc.bookingId = :bookingId', { bookingId: filters.bookingId });
        }
        if (filters.documentType) {
            qb.andWhere('doc.documentType = :documentType', { documentType: filters.documentType });
        }
        if (filters.status) {
            qb.andWhere('doc.status = :status', { status: filters.status });
        }

        return qb;
    }

    async search(filters: any): Promise<CustomerDocument[]> {
        const qb = this.buildSearchQuery(filters);
        return qb.getMany();
    }

    async paginate(filters: any): Promise<{ items: CustomerDocument[]; total: number }> {
        const qb = this.buildSearchQuery(filters);
        const page = filters.page ?? 1;
        const limit = filters.limit ?? 10;
        const skip = (page - 1) * limit;

        qb.orderBy('doc.version', 'DESC');
        qb.skip(skip).take(limit);

        const [items, total] = await qb.getManyAndCount();
        return { items, total };
    }
}
