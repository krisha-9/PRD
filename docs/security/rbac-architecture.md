# RBAC & Permissions Engine Architecture

This document describes the design and implementation of the Role-Based Access Control (RBAC) and Permissions Engine for the real estate platform.

## Architecture Overview

The system uses a **Permission-Based Access Control** model. Endpoints are protected primarily by checking specific permissions (`resource:action`), while Roles (e.g., `SUPER_ADMIN`) are used only for platform-level administrative overrides or coarse-grained control.

```mermaid
graph TD
    User[User] -->|assigned to| UserRole[UserRole Mapping]
    UserRole -->|defines role| Role[Role]
    Role -->|contains| RolePermission[RolePermission Mapping]
    RolePermission -->|defines| Permission[Permission]
    
    style User fill:#d4edda,stroke:#28a745,stroke-width:2px
    style Role fill:#cce5ff,stroke:#004085,stroke-width:2px
    style Permission fill:#f8d7da,stroke:#721c24,stroke-width:2px
```

## Core Components

### 1. Role and Permission Resolution
Permissions are represented as a string tuple `resource:action` (e.g., `users:create`, `roles:assign`).
The system resolves a user's permissions through the following path:
1. Fetch all active user roles from `user_roles`.
2. Check that each role is active (`isActive = true`) and not soft-deleted.
3. Fetch all active permissions assigned to those roles via `role_permissions` and `permissions`.
4. Return the flat list of unique permission strings: `string[]`.

### 2. Redis Permission Cache Strategy
To avoid querying the database on every HTTP request, resolved permissions are cached in Redis.

- **Cache Key Pattern**: `re_platform:user_permissions:${userId}`
- **Cache Content**: JSON array of permissions, e.g. `["users:create", "users:read"]`
- **Cache TTL**: 1 Hour (3600 seconds)

### 3. Redis Failure Fallback Mechanism
If the Redis cluster is down or encounters network timeouts, authorization **must not** fail. The system catches connection errors and falls back to a database query to resolve permissions.

```mermaid
sequenceDiagram
    participant Guard as PermissionsGuard
    participant Service as AuthorizationService
    participant Redis as Redis Service
    participant DB as PostgreSQL
    
    Guard->>Service: checkUserPermissions(userId, required)
    Service->>Redis: GET re_platform:user_permissions:{userId}
    alt Redis Online (Cache Hit)
        Redis-->>Service: ["users:create", "users:read"]
    else Redis Online (Cache Miss)
        Redis-->>Service: null
        Service->>DB: findUserPermissions(userId)
        DB-->>Service: Permission Entities
        Service->>Redis: SETEX re_platform:user_permissions:{userId} 3600
    else Redis Offline (Fallback)
        Redis-->>Service: Error / Timeout
        Note over Service: Catch error and log warning
        Service->>DB: findUserPermissions(userId)
        DB-->>Service: Permission Entities
    end
    Service-->>Guard: boolean (Authorized/Unauthorized)
```

---

## Cache Invalidation Strategy

To ensure real-time security, the permissions cache for affected users is invalidated immediately when authorization roles or mappings change.

| Trigger Event | Action | Target Cache Invalidation |
|---|---|---|
| Assign role to user | `assignRoleToUser(userId, roleId)` | Delete `re_platform:user_permissions:${userId}` |
| Revoke role from user | `removeRoleFromUser(userId, roleId)` | Delete `re_platform:user_permissions:${userId}` |
| Update role details / status | `updateRole(roleId, dto)` | Delete cache for all users assigned to `roleId` |
| Delete/deactivate role | `deleteRole(roleId)` | Delete cache for all users assigned to `roleId` |
| Assign permission to role | `assignPermissionToRole(roleId, permissionId)` | Delete cache for all users assigned to `roleId` |
| Revoke permission from role | `removePermissionFromRole(roleId, permissionId)` | Delete cache for all users assigned to `roleId` |
| Update permission status / details | `updatePermission(permissionId, dto)` | Delete cache for all users assigned to any role mapped to `permissionId` |

---

## Audit Event Architecture

All authorization decisions that fail or represent potential security threats are written to the database audit log via `AuditEventRepository` to support security monitoring and threat detection.

### Audit Actions
- **`AUTHORIZATION_FAILURE`**: Logged when an authenticated user attempts to access an endpoint but lacks the required permissions.
- **`PERMISSION_ESCALATION_ATTEMPT`**: Logged when a user tries to access restricted administrative roles or endpoints without authorization, or requests resources outside their bounds.
- **`ACCESS_DENIED`**: General access denial at the HTTP guard level.

### Schema Fields
Each security audit event contains:
- `userId`: ID of the executing user.
- `eventType`: `SECURITY`
- `module`: `'AUTH'`
- `action`: `AUTHORIZATION_FAILURE` or `PERMISSION_ESCALATION_ATTEMPT`
- `metadata`: JSON payload containing details (e.g. `resource`, `action`, `requiredPermissions`, `timestamp`).
- `ipAddress`: Client IP address.
- `userAgent`: Client User-Agent.
