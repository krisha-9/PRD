# Round Robin Engine

This document details the algorithm, selection logic, and load balancing implementation of the Round Robin Lead Assignment system.

## Selection Algorithm

The Round Robin engine distributes leads sequentially to active agents inside a given team to ensure an even workload.

```mermaid
sequenceDiagram
    participant Service as RoundRobinService
    participant TeamRepo as TeamMemberRepository
    participant AssignRepo as LeadAssignmentRepository
    participant DB as PostgreSQL
    
    Service->>TeamRepo: Fetch active members for teamId
    TeamRepo-->>Service: List of userIds
    Service->>AssignRepo: Find last assignment timestamp for each userId
    AssignRepo-->>Service: User ID ordered by least recently assigned
    Note over Service: Select first candidate (least recently assigned)
    Service->>DB: Update lead.assignedToUserId & insert lead_assignments
    DB-->>Service: Success
```

## Selection Rules

1. **Active Filter**:
   - Only active team members (`team_members.isActive = true`) are fetched.
   - The user profile must also be checked to verify the account is active.
2. **Sequential Queue (Least Recently Assigned)**:
   - To find the next candidate:
     We fetch the list of team members, then left join with their most recent `lead_assignments` timestamp.
     Any team member who has **never** received a lead is prioritized first (sorted with null timestamps at the beginning).
     The remaining members are sorted by `assignedAt` in ascending order.
     We pick the top agent.
3. **Queue Updates**:
   - Immediately upon assignment, we write a `LeadAssignment` record. The `assignedAt` timestamp of this record serves as their last assigned time for the next execution.
