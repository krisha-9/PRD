import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '../../../core/auth/repositories/base.repository';
import { LegalTimelineEvent } from '../entities/legal-timeline-event.entity';

@Injectable()
export class LegalTimelineEventRepository extends BaseRepository<LegalTimelineEvent> {
    constructor(
        @InjectRepository(LegalTimelineEvent)
        private readonly timelineRepo: Repository<LegalTimelineEvent>,
    ) {
        super(timelineRepo);
    }

    async findByBooking(bookingId: string): Promise<LegalTimelineEvent[]> {
        return this.timelineRepo.find({
            where: { bookingId },
            order: { eventTime: 'ASC' },
        });
    }

    async findByCustomer(customerId: string): Promise<LegalTimelineEvent[]> {
        return this.timelineRepo.find({
            where: { customerId },
            order: { eventTime: 'ASC' },
        });
    }
}
