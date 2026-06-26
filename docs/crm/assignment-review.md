# Assignment Security & Operational Review

This document provides a security review of authorization rules, analytics foundations, and future scalability.

## Security and Permission Control

All assignment endpoints are secured at the API boundary using `PermissionsGuard`.

| Route | Method | Required Permission | Audit Action |
|---|---|---|---|
| `/leads/:id/assign` | `POST` | `leads:assign` | `LEAD_ASSIGNED` |
| `/leads/:id/reassign` | `POST` | `leads:reassign` | `LEAD_REASSIGNED` |
| `/leads/:id/round-robin` | `POST` | `leads:assign` | `LEAD_ROUND_ROBIN_ASSIGNED` |
| `/leads/:id/team-assign` | `POST` | `leads:team-assign` | `LEAD_TEAM_ASSIGNED` |
| `/leads/:id/assignment-history` | `GET` | `leads:assignment-history` | - |
| `/assignment/metrics` | `GET` | `leads:assignment-metrics` | - |

---

## Analytics Foundation

The assignment metrics endpoint (`GET /assignment/metrics`) calculates statistical data for manager dashboards:
1. **Assignments Per User**: Count of leads assigned to each user ID.
2. **Assignments Per Team**: Count of leads processed by each team ID.
3. **Round Robin Distribution**: History of sequential agent hits.
4. **Reassignment Count**: Count of leads that have transitioned assignees more than once.
5. **Average Assignment Load**: Average active leads currently in `ASSIGNED` or `CONTACTED` status per active agent.

---

## Future AI Assignment Hooks

To support automated, intelligence-driven routing (e.g. matching lead profile to agent conversion rate):
- The `LeadAssignment` table keeps a clean historical log of who assigned what, when, and how.
- By cross-referencing `lead_assignments` with eventual converted statuses (`BOOKING` or `LOST`), future machine learning models can calculate agent conversion scores per lead source, allowing the assignment engine to query the AI recommendations instead of standard round robin.
