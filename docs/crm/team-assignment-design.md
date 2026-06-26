# Team Assignment Design

This document details the layout, data structure, and routing rules for distributing leads to assignment teams.

## Team Ownership Model

A Lead is assigned to an agent who belongs to an `AssignmentTeam`. The team definition governs the boundaries of who can view or process the lead.

### 1. AssignmentTeam Entity
Tracks the operational group name, description, and status.
- Primary key: `id` (UUID)
- Fields: `name` (unique), `description`, `isActive`.

### 2. TeamMember Mapping
Defines which users belong to which assignment teams.
- Composite Unique Index: `[teamId, userId]` to prevent duplicate membership mappings.
- Status: `isActive` boolean allows disabling membership temporarily (e.g. during vacations) without deleting history.

## Team-Based Routing Execution

When a lead is routed to a team:
1. The client requests assignment to a team via the endpoint:
   `POST /leads/:id/team-assign` with `teamId`.
2. The engine resolves the members inside the team.
3. It uses the `RoundRobinService` to select the next agent inside that team.
4. If no active members are found in the team, the system falls back to assigning the lead to the team's manager or holding it in a `NEW` unassigned pool.
