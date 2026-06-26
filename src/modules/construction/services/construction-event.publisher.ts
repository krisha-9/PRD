import { Injectable, Logger } from '@nestjs/common';
import { Subject } from 'rxjs';

export interface StandardConstructionEventPayload {
    eventId: string;
    correlationId: string;
    entityType: string;
    entityId: string;
    projectId?: string | null;
    milestoneId?: string | null;
    userId?: string | null;
    occurredAt: string;
    eventName: string;
    metadata?: Record<string, any> | null;
}

@Injectable()
export class ConstructionEventPublisher {
    private readonly logger = new Logger(ConstructionEventPublisher.name);
    private readonly eventSubject = new Subject<StandardConstructionEventPayload>();

    get events$() {
        return this.eventSubject.asObservable();
    }

    publish(event: Omit<StandardConstructionEventPayload, 'occurredAt'>) {
        const payload: StandardConstructionEventPayload = {
            ...event,
            occurredAt: new Date().toISOString(),
        };
        this.logger.log(`Publishing construction event: ${event.eventName} - Correlation: ${event.correlationId}`);
        this.eventSubject.next(payload);
    }
}
