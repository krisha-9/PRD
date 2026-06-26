# CRM Lead Management Architecture

This document describes the architectural layout, modular boundaries, database models, and auditing standards of the CRM Lead Management module.

## Module Boundaries

The CRM Lead Management is placed in its own NestJS module `CrmModule` under `src/modules/crm/`. It depends on the `AuthModule` for user details, session information, and guard protection.

```mermaid
graph TD
    AppModule[AppModule] --> CoreModules[Core Modules: Auth, Database]
    AppModule --> CrmModule[CrmModule]
    CrmModule -->|Uses Guards / Types| AuthModule[AuthModule]
    CrmModule -->|Persists to| Database[PostgreSQL]
```

## Database Schema Design

### 1. Entity Relationships
The core entities are `Lead` and `LeadNote`.
- **`Lead`**: Holds contact details, current status, assignment details, and source tracker.
- **`LeadNote`**: Houses interaction logs and status transition descriptions. Each note has a many-to-one relationship with `Lead`.

```mermaid
erDiagram
    Lead {
        uuid id PK
        varchar leadNumber UK
        varchar firstName
        varchar lastName
        varchar email
        varchar phone
        enum source
        enum status
        uuid assignedToUserId FK
        timestamp assignedAt
        uuid assignedBy
        uuid leadOwnerId
        varchar projectInterested
        numeric budget
        text remarks
        uuid createdBy
        uuid updatedBy
        timestamp createdAt
        timestamp updatedAt
        timestamp deletedAt
    }
    
    LeadNote {
        uuid id PK
        uuid leadId FK
        text note
        uuid createdBy
        timestamp createdAt
        timestamp updatedAt
    }

    Lead ||--o{ LeadNote : "has notes"
```

## Lead Number Sequence

To prevent race conditions, the system uses a native PostgreSQL sequence to generate incremental lead numbers:

```sql
CREATE SEQUENCE IF NOT EXISTS lead_number_seq;
```

Lead numbers will be formatted as `LEAD-XXXXXX` (e.g., `LEAD-000001`) from the next sequence value:
```sql
SELECT nextval('lead_number_seq');
```

## Auditing and Reporting

### Audit Requirements
Every crucial operational event in a Lead's lifecycle must write an audit record to the `audit_events` table via the `AuditEventRepository`. 
CRM operational events will be logged using the **`CRM_EVENT`** audit event type.

Supported event actions:
- `LEAD_CREATED`: Logged when a new lead is created.
- `LEAD_UPDATED`: Logged when metadata (e.g., budget, remarks, name) changes.
- `LEAD_DELETED`: Logged when a lead is soft-deleted.
- `LEAD_STATUS_CHANGED`: Logged on state changes. Includes original and destination state in metadata.
- `LEAD_NOTE_ADDED`: Logged when comments or notes are appended to the lead.

### Reporting Requirements
Database indexes are placed on fields commonly queried by reporting interfaces:
- `status` and `source` for funnel conversion metrics.
- `assignedToUserId` and `leadOwnerId` for agent-wise pipeline statistics.
- `createdAt` for historical reporting and trend calculation.
