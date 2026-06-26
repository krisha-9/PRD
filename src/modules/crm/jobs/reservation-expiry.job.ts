import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { ReservationsService } from '../services/reservations.service';
import { ReservationRepository } from '../repositories/reservation.repository';

@Injectable()
export class ReservationExpiryJob {
    private readonly logger = new Logger(ReservationExpiryJob.name);

    constructor(
        private readonly reservationsService: ReservationsService,
        private readonly reservationRepo: ReservationRepository,
    ) {}

    @Cron('*/5 * * * *')
    async checkExpiredReservations() {
        this.logger.log('Checking for expired unit reservations...');
        try {
            const expired = await this.reservationRepo.findExpiredReservations();
            if (expired.length > 0) {
                this.logger.log(`Found ${expired.length} expired reservations.`);
            }

            for (const res of expired) {
                try {
                    await this.reservationsService.expireReservation(res.id, 'SYSTEM');
                    this.logger.log(`Successfully expired reservation ${res.reservationNumber}`);
                } catch (err: any) {
                    this.logger.error(`Failed to expire reservation ${res.reservationNumber}: ${err.message}`);
                }
            }
        } catch (err: any) {
            this.logger.error(`Error in reservation expiry job: ${err.message}`);
        }
    }
}
