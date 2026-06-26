import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, LessThan } from 'typeorm';
import { BaseRepository } from '../../../core/auth/repositories/base.repository';
import { UnitReservation } from '../entities/unit-reservation.entity';
import { ReservationStatus } from '../enums/reservation-status.enum';
import { ReservationSearchDto } from '../dto/reservation-search.dto';

@Injectable()
export class ReservationRepository extends BaseRepository<UnitReservation> {
    constructor(
        @InjectRepository(UnitReservation)
        private readonly reservationRepo: Repository<UnitReservation>,
    ) {
        super(reservationRepo);
    }

    async findByConvertedBooking(bookingId: string): Promise<UnitReservation | null> {
        return this.reservationRepo.findOne({
            where: { convertedBookingId: bookingId },
        });
    }

    async findActiveReservations(): Promise<UnitReservation[]> {
        return this.reservationRepo.find({
            where: { status: ReservationStatus.ACTIVE },
        });
    }

    async findExpiredReservations(): Promise<UnitReservation[]> {
        return this.reservationRepo.find({
            where: {
                status: ReservationStatus.ACTIVE,
                reservationExpiryAt: LessThan(new Date()),
            },
        });
    }

    async findByUnit(unitId: string): Promise<UnitReservation[]> {
        return this.reservationRepo.find({
            where: { unitId },
            order: { createdAt: 'DESC' },
        });
    }

    async findByLead(leadId: string): Promise<UnitReservation[]> {
        return this.reservationRepo.find({
            where: { leadId },
            order: { createdAt: 'DESC' },
        });
    }

    private buildSearchQuery(filters: ReservationSearchDto) {
        const qb = this.getQueryBuilder('reservation');

        if (filters.unitId) {
            qb.andWhere('reservation.unitId = :unitId', { unitId: filters.unitId });
        }
        if (filters.leadId) {
            qb.andWhere('reservation.leadId = :leadId', { leadId: filters.leadId });
        }
        if (filters.status) {
            qb.andWhere('reservation.status = :status', { status: filters.status });
        }
        if (filters.reservationNumber) {
            qb.andWhere('reservation.reservationNumber = :reservationNumber', {
                reservationNumber: filters.reservationNumber,
            });
        }

        return qb;
    }

    async search(filters: ReservationSearchDto): Promise<UnitReservation[]> {
        const qb = this.buildSearchQuery(filters);
        return qb.getMany();
    }

    async paginate(filters: ReservationSearchDto): Promise<{ items: UnitReservation[]; total: number }> {
        const qb = this.buildSearchQuery(filters);
        const page = filters.page ?? 1;
        const limit = filters.limit ?? 10;
        const skip = (page - 1) * limit;

        qb.orderBy('reservation.createdAt', 'DESC');
        qb.skip(skip).take(limit);

        const [items, total] = await qb.getManyAndCount();
        return { items, total };
    }
}
