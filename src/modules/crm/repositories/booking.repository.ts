import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '../../../core/auth/repositories/base.repository';
import { Booking } from '../entities/booking.entity';
import { BookingStatus } from '../enums/booking-status.enum';
import { BookingSearchDto } from '../dto/booking-search.dto';

@Injectable()
export class BookingRepository extends BaseRepository<Booking> {
    constructor(
        @InjectRepository(Booking)
        private readonly bookingRepo: Repository<Booking>,
    ) {
        super(bookingRepo);
    }

    async findByBookingNumber(bookingNumber: string): Promise<Booking | null> {
        return this.bookingRepo.findOne({
            where: { bookingNumber },
        });
    }

    async findByLead(leadId: string): Promise<Booking[]> {
        return this.bookingRepo.find({
            where: { leadId },
            order: { bookingDate: 'DESC' },
        });
    }

    async findByProject(projectId: string): Promise<Booking[]> {
        return this.bookingRepo.find({
            where: { projectId },
            order: { bookingDate: 'DESC' },
        });
    }

    async findBookedUnits(): Promise<Booking[]> {
        return this.bookingRepo.find({
            where: { bookingStatus: BookingStatus.BOOKED },
        });
    }

    private buildSearchQuery(filters: BookingSearchDto) {
        const qb = this.getQueryBuilder('booking');

        if (filters.leadId) {
            qb.andWhere('booking.leadId = :leadId', { leadId: filters.leadId });
        }
        if (filters.bookingStatus) {
            qb.andWhere('booking.bookingStatus = :bookingStatus', { bookingStatus: filters.bookingStatus });
        }
        if (filters.projectId) {
            qb.andWhere('booking.projectId = :projectId', { projectId: filters.projectId });
        }
        if (filters.unitId) {
            qb.andWhere('booking.unitId = :unitId', { unitId: filters.unitId });
        }

        return qb;
    }

    async search(filters: BookingSearchDto): Promise<Booking[]> {
        const qb = this.buildSearchQuery(filters);
        return qb.getMany();
    }

    async paginate(filters: BookingSearchDto): Promise<{ items: Booking[]; total: number }> {
        const qb = this.buildSearchQuery(filters);
        const page = filters.page ?? 1;
        const limit = filters.limit ?? 10;
        const skip = (page - 1) * limit;

        qb.orderBy('booking.createdAt', 'DESC');
        qb.skip(skip).take(limit);

        const [items, total] = await qb.getManyAndCount();
        return { items, total };
    }
}
