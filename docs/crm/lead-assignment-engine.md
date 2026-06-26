# Lead Assignment Engine

This document details the planned design for the automated lead assignment mechanisms (Round Robin and Team-based routing) to be built in subsequent CRM phases.

## Overview
Automated lead assignment ensures leads are distributed fairly among agents and teams without manual bottlenecks.

```mermaid
graph TD
    LeadIn[New Lead Registered] --> MatchTeam{Match Team Rules?}
    MatchTeam -->|Yes: Branch/Project| TeamAssign[Route to Specific Agent Team]
    MatchTeam -->|No: Default| RoundRobin[Round Robin Engine]
    TeamAssign --> AgentRR[Agent Round Robin within Team]
    RoundRobin --> Distribute[Next Agent in Queue]
```

## Core Assignment Workflows

### 1. Round Robin Routing
Distributes incoming leads sequentially to a queue of active sales agents.
- **Agent Queue**: Maintained in Redis or database table tracking last-assigned timestamps.
- **Criteria**:
  - Agent must be active (`isActive = true`).
  - Agent status must be "Available" (not on leave or maximum load capacity).
- **Engine Execution**:
  1. Retrieve active agents sorted by `lastLeadAssignedAt` in ascending order.
  2. Select the first agent in the list.
  3. Assign the lead and update the agent's `lastLeadAssignedAt` to current timestamp.

### 2. Team-Based Assignment
Enables rules matching leads to specific groups of agents based on:
- **Location/Branch**: Matches property location to nearest branch office.
- **Project Type**: Matches budget/size to specialized luxury or affordable housing teams.
- **Source**: Leads from VIP portals routed to high-performing senior agents.

---

## Escalation and Timeouts
To ensure leads are contacted rapidly (e.g., within 15 minutes of registration):
1. **Response Timeout**: If an agent does not update the lead status from `ASSIGNED` to `CONTACTED` within a defined duration (e.g., 30 minutes), an escalation event is triggered.
2. **Auto-Reassignment**: The lead is revoked and placed back into the Round Robin pool for redistribution.
