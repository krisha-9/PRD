# Follow-Up Architecture

This document describes the architectural layout, database models, and repository interfaces of the CRM Follow-Up Management module.

## Module Integration

The Follow-Up module is registered within the `CrmModule` and integrates with `AuthModule` for user permissions and authentication guards, and `DatabaseConnectionsModule` for PostgreSQL TypeORM mappings.

```mermaid
graph TD
    AppModule[AppModule] --> Core[Core Modules: Auth, Database]
    AppModule --> CrmModule[CrmModule]
    CrmModule -->|Uses Guards / Decorators| AuthModule[AuthModule]
    CrmModule -->|Saves Audit Logs| AuditEventRepo[AuditEventRepository]
    CrmModule -->|Persists Entity| FollowUp[FollowUp Entity]
```

## Schema Relationships

The `FollowUp` entity links leads with agents to ensure timely progression along the pipeline.

```mermaid
erDiagram
    Lead {
        uuid id PK
        varchar leadNumber
    }

    FollowUp {
        uuid id PK
        uuid leadId FK
        uuid assignedUserId FK
        enum followUpType
        enum status
        timestamp scheduledAt
        text remarks
        timestamp completedAt
        uuid createdBy
        uuid updatedBy
        timestamp createdAt
        timestamp updatedAt
        timestamp deletedAt
    }

    Lead ||--o{ FollowUp : "has follow-ups"
```

## Data Schema & Indexes

Table Name: `follow_ups`

### Indexes
To optimize operational queries (e.g. daily schedules, pipeline audits), indexes are placed on:
- `leadId`: To fetch a lead's interaction logs.
- `assignedUserId`: For agent dashboard lookup.
- `status`: Filtering pending, missed, or completed items.
- `scheduledAt`: Querying today's tasks or overdue items.
- `createdAt`: For analytical sorting.

### Soft Delete
The entity includes a `deletedAt` date column to support soft deletion, aligning with the platform's overall soft-delete strategy.
