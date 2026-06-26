import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { BaseRepository } from '../../../core/auth/repositories/base.repository';
import { Agreement } from '../entities/agreement.entity';
import { AgreementStatus } from '../enums/agreement-status.enum';

@Injectable()
export class AgreementRepository extends BaseRepository<Agreement> {
    constructor(
        @InjectRepository(Agreement)
        private readonly agreementRepo: Repository<Agreement>,
    ) {
        super(agreementRepo);
    }

    async findActiveAgreement(bookingId: string): Promise<Agreement | null> {
        return this.agreementRepo.findOne({
            where: {
                bookingId,
                status: In([AgreementStatus.APPROVED, AgreementStatus.EXECUTED]),
            },
        });
    }

    private buildSearchQuery(filters: any) {
        const qb = this.getQueryBuilder('agreement');

        if (filters.customerId) {
            qb.andWhere('agreement.customerId = :customerId', { customerId: filters.customerId });
        }
        if (filters.bookingId) {
            qb.andWhere('agreement.bookingId = :bookingId', { bookingId: filters.bookingId });
        }
        if (filters.status) {
            qb.andWhere('agreement.status = :status', { status: filters.status });
        }
        if (filters.agreementNumber) {
            qb.andWhere('agreement.agreementNumber = :agreementNumber', {
                agreementNumber: filters.agreementNumber,
            });
        }

        return qb;
    }

    async search(filters: any): Promise<Agreement[]> {
        const qb = this.buildSearchQuery(filters);
        return qb.getMany();
    }

    async paginate(filters: any): Promise<{ items: Agreement[]; total: number }> {
        const qb = this.buildSearchQuery(filters);
        const page = filters.page ?? 1;
        const limit = filters.limit ?? 10;
        const skip = (page - 1) * limit;

        qb.orderBy('agreement.createdAt', 'DESC');
        qb.skip(skip).take(limit);

        const [items, total] = await qb.getManyAndCount();
        return { items, total };
    }
}
