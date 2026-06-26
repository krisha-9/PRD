import { Injectable, Logger } from '@nestjs/common';
import { Subject } from 'rxjs';

export interface StandardContractorEventPayload {
    eventId: string;
    correlationId: string;
    entityType: string;
    entityId: string;
    vendorId?: string | null;
    contractId?: string | null;
    workOrderId?: string | null;
    projectId?: string | null;
    userId?: string | null;
    occurredAt: string;
    eventName: string;
    metadata?: Record<string, any> | null;
}

@Injectable()
export class ContractorEventPublisher {
    private readonly logger = new Logger(ContractorEventPublisher.name);
    private readonly eventSubject = new Subject<StandardContractorEventPayload>();

    get events$() {
        return this.eventSubject.asObservable();
    }

    publish(event: Omit<StandardContractorEventPayload, 'occurredAt'>) {
        const payload: StandardContractorEventPayload = {
            ...event,
            occurredAt: new Date().toISOString(),
        };
        this.logger.log(`Publishing contractor event: ${event.eventName} - Correlation: ${event.correlationId}`);
        this.eventSubject.next(payload);
    }
}
