# Assignment Audit Model

This document specifies the auditing rules and metadata schemas for lead assignment operations.

## Audit Requirements

Every change in lead assignment must write a transaction-safe record to the central `audit_events` table using the `CRM_EVENT` type.

### Audit Actions
1. **`LEAD_ASSIGNED`**: Logged during initial manual assignment of a lead.
2. **`LEAD_REASSIGNED`**: Logged when a lead is transferred from one agent to another.
3. **`LEAD_TEAM_ASSIGNED`**: Logged when a lead is assigned to a team (and subsequently routed to a team agent).
4. **`LEAD_ROUND_ROBIN_ASSIGNED`**: Logged when the round robin engine executes assignment.

## Metadata Payload Specifications

The `metadata` field of the audit event must contain:

```json
{
  "leadId": "lead-uuid-string",
  "previousUser": "previous-agent-uuid-or-null",
  "newUser": "new-agent-uuid-string",
  "teamId": "team-uuid-or-null",
  "assignmentType": "MANUAL | ROUND_ROBIN | TEAM | AUTO",
  "timestamp": "ISO-8601-datetime-string"
}
```

Audit records are linked to the executing user's ID, and also store:
- `ipAddress`: Client's IP address.
- `userAgent`: Client's browser/API user agent.
