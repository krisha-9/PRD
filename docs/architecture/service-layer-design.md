# Service Layer Design - Authentication Domain

This document defines the architecture, responsibilities, boundaries, and dependency flows for the Authentication service layer.

---

## 1. Architectural Boundaries & Clean Architecture Flow

The application follows clean architecture principles, separating the persistence layer (repositories) from application use-cases (services). 

```mermaid
graph TD
    Controller[Controllers / API Gateway Future] -->|Invoke Use Cases| Service[Services Layer]
    Service -->|Query/Persist Data| Repository[Repositories Layer]
    Repository -->|Interacts| DB[(PostgreSQL)]
```

### Dependency Rules:
1. **Unidirectional Dependency**: Services depend on repositories. Repositories must never depend on services.
2. **Persistence Isolation**: Services do not execute direct SQL or raw query builder commands. They delegate to repositories.
3. **No Business Logic in Repositories**: Repositories are strictly query wrappers, providing basic filters (e.g. soft-delete checks) and explicit joins. Business validation, state management, encryption, and authorization checks belong exclusively in the Services layer.

---

## 2. Service Responsibilities and Boundaries

We implement four core services inside the `AuthModule`:

### A. UsersService
*   **Create User**: Accept email, passwordHash, firstName, lastName, etc. Enforce password complexity (at least 8 chars, mixed casing, numeric, and special characters) and email uniqueness check.
*   **Update User**: Perform partial updates of user details, ensuring email uniqueness if modified.
*   **Soft Delete User**: Mark `deletedAt` timestamp using the `UserRepository`.
*   **Get User**: Retrieve a user by ID or email.
*   **Search Users**: Retrieve a paginated list of users using search filters.

### B. RolesService
*   **Create Role**: Create a new role (e.g., name, code, description) checking for code uniqueness.
*   **Update Role**: Modify role metadata.
*   **Delete Role**: Mark `deletedAt` for soft-delete.
*   **Assign Role to User**: Associate a user with a role by creating a `UserRole` record. Check for duplicates.
*   **Remove Role from User**: Delete the mapping record in `UserRole` table.

### C. PermissionsService
*   **Create Permission**: Define resource and action (e.g. `bookings:approve`).
*   **Update Permission**: Modify permission metadata.
*   **Assign Permission to Role**: Map a permission to a role via `RolePermission` join table.
*   **Remove Permission from Role**: Remove the mapping record in `RolePermission` table.

### D. SessionsService
*   **Get Active Sessions**: Fetch user sessions where `status = ACTIVE` and `expiresAt > NOW()`.
*   **Revoke Session**: Update session status to `REVOKED` and set `logoutTimestamp`.
*   **Revoke All Sessions**: Revoke all active sessions for a specific user ID.

---

## 3. Dependency Flow & Mapping

```mermaid
graph TD
    subgraph Services
        US[UsersService]
        RS[RolesService]
        PS[PermissionsService]
        SS[SessionsService]
    end

    subgraph Repositories
        UR[UserRepository]
        RR[RoleRepository]
        PR[PermissionRepository]
        URR[UserRoleRepository]
        RPR[RolePermissionRepository]
        SR[SessionRepository]
    end

    US --> UR
    RS --> RR
    RS --> URR
    PS --> PR
    PS --> RPR
    SS --> SR
```

---

## 4. Verification: Thin Repositories

An audit of the repository layer confirms:
- **`BaseRepository`**: Contains only query builder setup and generic CRUD.
- **`UserRepository`**: Contains only `findUserWithRoles` query builder mapping.
- **`RoleRepository`**: Contains only `findWithPermissions` query builder mapping.
- All other repositories (`PermissionRepository`, `UserRoleRepository`, `RolePermissionRepository`, `SessionRepository`, `RefreshTokenRepository`) are empty subclasses.
- **Result**: No business rules, validations, mapping logic, password operations, or workflow decisions exist within the persistence layer.
