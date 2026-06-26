# Follow-Up Workflow Design

This document details the lifecycle, transition rules, and audit logging specifications for CRM follow-ups.

## Follow-Up Lifecycle

Follow-ups are structured activities scheduled by agents to contact leads. Each follow-up starts as `PENDING` and must be resolved into one of the terminal/transition states.

```mermaid
stateDiagram-v2
    [*] --> PENDING
    PENDING --> COMPLETED : Complete activity
    PENDING --> MISSED : Overdue/No contact
    PENDING --> CANCELLED : Discarded
    PENDING --> RESCHEDULED : Set new time
    
    COMPLETED --> [*]
    MISSED --> [*]
    CANCELLED --> [*]
    RESCHEDULED --> [*]
```

## Transition Validation Rules

To prevent stale scheduling data and guarantee data integrity:
1. **PENDING is the only source state**:
   - Only follow-ups currently in a `PENDING` status can be changed to `COMPLETED`, `MISSED`, `CANCELLED`, or `RESCHEDULED`.
   - Once a follow-up is `COMPLETED`, `MISSED`, or `CANCELLED`, its state is final.
2. **Rescheduling Flow**:
   - Rescheduling updates the status of the current follow-up to `RESCHEDULED` and requires updating `scheduledAt` (or creating a new progressive follow-up).
3. **Completion Date**:
   - Transitioning to `COMPLETED` sets `completedAt` to the current timestamp.

---

## Audit Logs

All changes to a follow-up's status are logged under the **`CRM_EVENT`** audit event type.

Supported events and metadata mappings:

| Action | Source Status | Target Status | Audit Metadata Payload |
|---|---|---|---|
| `FOLLOWUP_CREATED` | - | `PENDING` | `followUpId`, `leadId`, `userId`, `oldStatus = null`, `newStatus = PENDING` |
| `FOLLOWUP_UPDATED` | Any | Any | `followUpId`, `leadId`, `userId`, `updatedFields` |
| `FOLLOWUP_COMPLETED` | `PENDING` | `COMPLETED` | `followUpId`, `leadId`, `userId`, `oldStatus = PENDING`, `newStatus = COMPLETED` |
| `FOLLOWUP_MISSED` | `PENDING` | `MISSED` | `followUpId`, `leadId`, `userId`, `oldStatus = PENDING`, `newStatus = MISSED` |
| `FOLLOWUP_CANCELLED` | `PENDING` | `CANCELLED` | `followUpId`, `leadId`, `userId`, `oldStatus = PENDING`, `newStatus = CANCELLED` |
| `FOLLOWUP_RESCHEDULED` | `PENDING` | `RESCHEDULED` | `followUpId`, `leadId`, `userId`, `oldStatus = PENDING`, `newStatus = RESCHEDULED`, `newScheduledAt` |
