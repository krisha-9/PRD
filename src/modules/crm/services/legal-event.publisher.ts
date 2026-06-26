import { Injectable, Logger } from '@nestjs/common';
import { Subject } from 'rxjs';

export interface StandardLegalEventPayload {
    eventId: string;
    correlationId: string;
    entityType: string;
    entityId: string;
    customerId: string;
    bookingId: string;
    userId?: string | null;
    occurredAt: string;
    eventName: string;
    metadata?: Record<string, any> | null;
}

@Injectable()
export class LegalEventPublisher {
    private readonly logger = new Logger(LegalEventPublisher.name);
    private readonly eventSubject = new Subject<StandardLegalEventPayload>();

    get events$() {
        return this.eventSubject.asObservable();
    }

    publish(event: Omit<StandardLegalEventPayload, 'occurredAt'>) {
        const payload: StandardLegalEventPayload = {
            ...event,
            occurredAt: new Date().toISOString(),
        };
        this.logger.log(`Publishing legal event: ${event.eventName} - Correlation: ${event.correlationId}`);
        this.eventSubject.next(payload);
    }
}
