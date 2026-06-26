# Authorization Design Review

This document provides a security and operational review of the RBAC and Permission Engine implementation.

## Security Design Verification

### 1. Verification of Role/Permission Resolution Path
- **Goal**: Ensure that deactivating or deleting a role or permission takes effect immediately or within bounded cache lifetimes.
- **Resolution**:
  - The SQL query joins `users`, `user_roles`, `roles`, `role_permissions`, and `permissions`.
  - The query filters on `role.isActive = true` and `role.deletedAt IS NULL`.
  - The query filters on `permission.isActive = true` and `permission.deletedAt IS NULL`.
  - If a role is marked inactive or soft-deleted, it is automatically excluded from permission compilation.
  - Active cache invalidation ensures that changing these tables deletes cached values in Redis immediately.

### 2. Privilege Escalation Detection
- **Threat**: An attacker tries to guess roles or spoof authorizations to gain elevated privileges.
- **Response**:
  - The `RolesGuard` and `PermissionsGuard` run on the server side after validation of the cryptographic JWT signature.
  - Any failed match triggers immediate audit logging of `PERMISSION_ESCALATION_ATTEMPT`.
  - Audit logs are written directly to the database and cannot be tampered with by the user.

### 3. Redis Failure Resilience Review
- **Threat**: The Redis instance crashes, becomes unreachable, or experiences latency spikes, leading to denial of service for all API calls.
- **Resilience**:
  - All calls to `redisService` inside `AuthorizationService` are wrapped in `try/catch` blocks.
  - If Redis fails, the error is logged as a warning, and the system queries the primary SQL database.
  - Performance degrades slightly due to direct DB queries, but access control and user authorization remain fully functional.

---

## Threat Model & Risk Analysis

| Threat Scenario | Risk Level | Mitigation Strategy | Guard / Service Logic |
|---|---|---|---|
| **Stale Permissions Cache**: A user is fired/demoted, but their Redis cache keeps their old permissions active for 1 hour. | **High** | Active Cache Invalidation on role revocation or user-role updates. | `RolesService.removeRoleFromUser` calls `invalidateUserPermissionsCache`. |
| **Token-Cache Mismatch**: User's role is deactivated in the DB, but their access token contains the old role lists. | **Medium** | Enforce Permission-based guards querying the real-time cache rather than relying solely on JWT payloads. | `PermissionsGuard` uses `AuthorizationService.checkUserPermissions` which checks live DB/Redis. |
| **Brute Force Role Probing**: Attacker scans various administrative endpoints to see which ones are poorly protected. | **Medium** | Logging of all authorization failures. Security tooling can monitor `AUTHORIZATION_FAILURE` frequency. | `PermissionsGuard` registers audit event with IP, User-Agent, and requested permission. |
| **Denial of Service via Redis Outage**: An outage in Redis halts all API route execution because guards fail closed. | **High** | Soft fail-open for caching layer. If Redis is unavailable, query PostgreSQL directly. | `AuthorizationService.getUserPermissions` falls back to `findUserPermissions` on redis errors. |

---

## Audit Logs Schema Mapping

For each authorization failure, the audit event record is populated as follows:

```json
{
  "eventType": "SECURITY",
  "module": "AUTH",
  "action": "AUTHORIZATION_FAILURE",
  "userId": "usr_1234567890",
  "entityType": "User",
  "entityId": "usr_1234567890",
  "metadata": {
    "resource": "users",
    "action": "create",
    "requiredPermissions": ["users:create"],
    "message": "User usr_1234567890 was denied authorization to users:create."
  },
  "ipAddress": "192.168.1.50",
  "userAgent": "Mozilla/5.0...",
  "createdAt": "2026-06-24T14:35:19.000Z"
}
```
