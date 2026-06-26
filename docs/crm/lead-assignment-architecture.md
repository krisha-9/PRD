# Lead Assignment Architecture

This document describes the high-level design of the CRM Lead Assignment Engine, outlining the database models, relationships, and user roles involved in distributing ownership of leads.

## Workflow Relationships

The assignment system links Leads with Team Management. It records every change in ownership in an immutable log (`lead_assignments`).

```mermaid
erDiagram
    Lead {
        uuid id PK
        varchar leadNumber UK
        uuid assignedToUserId FK
        timestamp assignedAt
        uuid assignedBy
        uuid leadOwnerId
    }

    LeadAssignment {
        uuid id PK
        uuid leadId FK
        uuid assignedToUserId
        uuid assignedByUserId
        enum assignmentType
        text assignmentReason
        uuid previousAssignedUserId
        timestamp assignedAt
    }

    AssignmentTeam {
        uuid id PK
        varchar name UK
        text description
        boolean isActive
    }

    TeamMember {
        uuid id PK
        uuid teamId FK
        uuid userId FK
        boolean isActive
        timestamp joinedAt
    }

    Lead ||--o{ LeadAssignment : "tracks history"
    AssignmentTeam ||--o{ TeamMember : "contains"
```

## Core Workflows

### 1. Manual Assignment
An administrator or manager assigns a lead directly to a specific sales agent.
- Requires `leads:assign` permission.
- Updates the `Lead` entity's `assignedToUserId`, `assignedAt`, and `assignedBy`.
- Appends a new `LeadAssignment` history row with `assignmentType = MANUAL`.

### 2. Reassignment
When a lead needs to be transferred to another agent (e.g., due to workload, leave, or matching client requests).
- Requires `leads:reassign` permission.
- Checks if the lead exists and is active.
- Resolves the current assignee as `previousAssignedUserId`.
- Updates `Lead` entity and inserts a `LeadAssignment` row with `assignmentType = MANUAL` or `AUTO` with a description.
