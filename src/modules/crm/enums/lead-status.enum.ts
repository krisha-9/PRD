export enum LeadStatus {
    NEW = 'NEW',
    ASSIGNED = 'ASSIGNED',
    CONTACTED = 'CONTACTED',
    INTERESTED = 'INTERESTED',
    SITE_VISIT_SCHEDULED = 'SITE_VISIT_SCHEDULED',
    SITE_VISIT_COMPLETED = 'SITE_VISIT_COMPLETED',
    NEGOTIATION = 'NEGOTIATION',
    BOOKING = 'BOOKING',
    CUSTOMER_CONVERTED = 'CUSTOMER_CONVERTED',
    LOST = 'LOST',
}

export const LEAD_STATUS_TRANSITIONS: Record<LeadStatus, LeadStatus[]> = {
    [LeadStatus.NEW]: [LeadStatus.ASSIGNED, LeadStatus.LOST],
    [LeadStatus.ASSIGNED]: [LeadStatus.CONTACTED, LeadStatus.LOST],
    [LeadStatus.CONTACTED]: [LeadStatus.INTERESTED, LeadStatus.LOST],
    [LeadStatus.INTERESTED]: [LeadStatus.SITE_VISIT_SCHEDULED, LeadStatus.LOST],
    [LeadStatus.SITE_VISIT_SCHEDULED]: [LeadStatus.SITE_VISIT_COMPLETED, LeadStatus.LOST],
    [LeadStatus.SITE_VISIT_COMPLETED]: [LeadStatus.NEGOTIATION, LeadStatus.LOST],
    [LeadStatus.NEGOTIATION]: [LeadStatus.BOOKING, LeadStatus.LOST],
    [LeadStatus.BOOKING]: [LeadStatus.CUSTOMER_CONVERTED, LeadStatus.LOST],
    [LeadStatus.CUSTOMER_CONVERTED]: [],
    [LeadStatus.LOST]: [],
};
