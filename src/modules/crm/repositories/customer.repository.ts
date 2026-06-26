import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '../../../core/auth/repositories/base.repository';
import { Customer } from '../entities/customer.entity';
import { CustomerSearchDto } from '../dto/customer-search.dto';

@Injectable()
export class CustomerRepository extends BaseRepository<Customer> {
    constructor(
        @InjectRepository(Customer)
        private readonly customerRepo: Repository<Customer>,
    ) {
        super(customerRepo);
    }

    async findByCustomerCode(customerCode: string): Promise<Customer | null> {
        return this.customerRepo.findOne({
            where: { customerCode },
        });
    }

    async findByLead(leadId: string): Promise<Customer | null> {
        return this.customerRepo.findOne({
            where: { leadId },
        });
    }

    async findByBooking(bookingId: string): Promise<Customer | null> {
        return this.customerRepo.findOne({
            where: { bookingId },
        });
    }

    private buildSearchQuery(filters: CustomerSearchDto) {
        const qb = this.getQueryBuilder('customer');

        if (filters.leadId) {
            qb.andWhere('customer.leadId = :leadId', { leadId: filters.leadId });
        }
        if (filters.bookingId) {
            qb.andWhere('customer.bookingId = :bookingId', { bookingId: filters.bookingId });
        }
        if (filters.email) {
            qb.andWhere('customer.email = :email', { email: filters.email });
        }
        if (filters.phone) {
            qb.andWhere('customer.phone = :phone', { phone: filters.phone });
        }

        return qb;
    }

    async search(filters: CustomerSearchDto): Promise<Customer[]> {
        const qb = this.buildSearchQuery(filters);
        return qb.getMany();
    }

    async paginate(filters: CustomerSearchDto): Promise<{ items: Customer[]; total: number }> {
        const qb = this.buildSearchQuery(filters);
        const page = filters.page ?? 1;
        const limit = filters.limit ?? 10;
        const skip = (page - 1) * limit;

        qb.orderBy('customer.createdAt', 'DESC');
        qb.skip(skip).take(limit);

        const [items, total] = await qb.getManyAndCount();
        return { items, total };
    }
}
