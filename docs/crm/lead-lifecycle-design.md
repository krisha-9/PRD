# Lead Lifecycle Design

This document details the lead states, allowed state transition workflows, validation rules, and the conversion processes.

## Lead States and Status Definitions

Leads progress through distinct pipeline stages as agents interact with prospective customers.

| Status | Code | Description |
|---|---|---|
| **New** | `NEW` | Initial state. Lead has been created but not yet assigned or processed. |
| **Assigned** | `ASSIGNED` | Assigned to a specific sales agent for outreach. |
| **Contacted** | `CONTACTED` | Outreach started. Attempted call/email/message completed. |
| **Interested** | `INTERESTED` | Lead has responded positively and shown interest in a listing or project. |
| **Site Visit Scheduled** | `SITE_VISIT_SCHEDULED` | Client has agreed to visit the property location; date is set. |
| **Site Visit Completed** | `SITE_VISIT_COMPLETED` | Visit was conducted. |
| **Negotiation** | `NEGOTIATION` | Financial proposals, discounts, or terms are being negotiated. |
| **Booking** | `BOOKING` | The client has signed/paid token money to book the property. Final conversion. |
| **Lost** | `LOST` | Lead is disqualified or no longer interested. |

---

## State Transition Rules

To maintain high pipeline integrity, status changes are validated at the service layer.

### Allowed Progressive Flow
Leads follow a progressive funnel:
```
NEW 
 └─► ASSIGNED 
      └─► CONTACTED 
           └─► INTERESTED 
                └─► SITE_VISIT_SCHEDULED 
                     └─► SITE_VISIT_COMPLETED 
                          └─► NEGOTIATION 
                               └─► BOOKING (Converted)
```

### Transition Validation Constraints
1. **Linear Progressive Check**:
   - The status transitions should not skip stages backward (e.g., transitioning from `NEGOTIATION` back to `NEW` is blocked).
2. **Terminal Disqualification (`LOST`)**:
   - A lead can transition to `LOST` from **any** non-terminal state.
   - Once a lead is in a `LOST` state, **no further transitions are allowed**. It is a terminal state.
3. **Completed Stage (`BOOKING`)**:
   - `BOOKING` is a terminal success stage. No further transitions are allowed.

### Validation Map (State Machine)
The allowed next states for each current state are defined below:

| Current Status | Allowed Next Statuses |
|---|---|
| `NEW` | `ASSIGNED`, `CONTACTED`, `LOST` |
| `ASSIGNED` | `CONTACTED`, `INTERESTED`, `LOST` |
| `CONTACTED` | `INTERESTED`, `SITE_VISIT_SCHEDULED`, `LOST` |
| `INTERESTED` | `SITE_VISIT_SCHEDULED`, `NEGOTIATION`, `LOST` |
| `SITE_VISIT_SCHEDULED` | `SITE_VISIT_COMPLETED`, `LOST` |
| `SITE_VISIT_COMPLETED` | `NEGOTIATION`, `BOOKING`, `LOST` |
| `NEGOTIATION` | `BOOKING`, `LOST` |
| `BOOKING` | None (Terminal Success) |
| `LOST` | None (Terminal Failure) |
