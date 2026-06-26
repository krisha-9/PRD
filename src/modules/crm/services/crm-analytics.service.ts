import { Injectable } from '@nestjs/common';
import { LeadRepository } from '../repositories/lead.repository';
import { NegotiationRepository } from '../repositories/negotiation.repository';
import { BookingRepository } from '../repositories/booking.repository';
import { CustomerRepository } from '../repositories/customer.repository';
import { NegotiationStatus } from '../enums/negotiation-status.enum';
import { BookingStatus } from '../enums/booking-status.enum';

@Injectable()
export class CrmAnalyticsService {
    constructor(
        private readonly leadRepo: LeadRepository,
        private readonly negotiationRepo: NegotiationRepository,
        private readonly bookingRepo: BookingRepository,
        private readonly customerRepo: CustomerRepository,
    ) {}

    async getConversionFunnel(): Promise<{
        qualifiedLeads: number;
        openNegotiations: number;
        offersShared: number;
        offersAccepted: number;
        bookingsCreated: number;
        bookingsConfirmed: number;
        customersConverted: number;
        conversionRate: number;
    }> {
        // Future optimization:
        // Materialized analytics table
        // Scheduled aggregation

        // 1. Qualified Leads: count all leads (as they are all qualified)
        const qualifiedLeads = await this.leadRepo.getQueryBuilder('lead').getCount();

        // 2. Open Negotiations: count negotiations in OPEN or IN_PROGRESS
        const openNegotiations = await this.negotiationRepo.getQueryBuilder('n')
            .where('n.status IN (:...statuses)', {
                statuses: [NegotiationStatus.OPEN, NegotiationStatus.IN_PROGRESS],
            })
            .getCount();

        // 3. Offers Shared: count negotiations in OFFER_SHARED or CUSTOMER_REVIEW
        const offersShared = await this.negotiationRepo.getQueryBuilder('n')
            .where('n.status IN (:...statuses)', {
                statuses: [NegotiationStatus.OFFER_SHARED, NegotiationStatus.CUSTOMER_REVIEW],
            })
            .getCount();

        // 4. Offers Accepted: count negotiations in ACCEPTED
        const offersAccepted = await this.negotiationRepo.getQueryBuilder('n')
            .where('n.status = :status', { status: NegotiationStatus.ACCEPTED })
            .getCount();

        // 5. Bookings Created: count all bookings
        const bookingsCreated = await this.bookingRepo.getQueryBuilder('b').getCount();

        // 6. Bookings Confirmed: count bookings in BOOKED
        const bookingsConfirmed = await this.bookingRepo.getQueryBuilder('b')
            .where('b.bookingStatus = :status', { status: BookingStatus.BOOKED })
            .getCount();

        // 7. Customers Converted: count all customers
        const customersConverted = await this.customerRepo.getQueryBuilder('c').getCount();

        // 8. Conversion Rate: (customersConverted / qualifiedLeads) * 100
        const conversionRate = qualifiedLeads > 0 ? (customersConverted / qualifiedLeads) * 100 : 0;

        return {
            qualifiedLeads,
            openNegotiations,
            offersShared,
            offersAccepted,
            bookingsCreated,
            bookingsConfirmed,
            customersConverted,
            conversionRate: parseFloat(conversionRate.toFixed(2)),
        };
    }
}
