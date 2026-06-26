# Authentication Foundation Database Schema Review

This document audits the normalization, indexing strategies, relationship integrity, and scalability parameters of the current 10 authentication entities in the Unified Real Estate Ecosystem.

---

## 1. Naming Conventions

### Findings & Observations
- **Table Pluralization**: Most tables follow standard pluralized conventions (`users`, `roles`, `permissions`, `refresh_tokens`, `user_sessions`, `password_resets`, `audit_events`, `user_roles`, `role_permissions`). However, [login-history.entity.ts](file:///d:/RealEstatePlatform/src/core/auth/entities/login-history.entity.ts) maps to `@Entity('login_history')` (singular). To maintain consistency, this must be renamed to `'login_histories'`.
- **Database Column Casing**: The entity properties use camelCase (e.g., `employeeCode`, `firstName`, `passwordHash`, `lastLoginAt`). Unless a custom naming strategy (e.g., TypeORM `SnakeNamingStrategy`) is globally configured, TypeORM will generate camelCase column names in PostgreSQL. In enterprise PostgreSQL, snake_case (`employee_code`, `first_name`, `password_hash`, `last_login_at`) is the standard to avoid having to double-quote column names in raw SQL queries.
- **Join Tables**: Join tables `user_roles` and `role_permissions` correctly name their foreign key ID fields (`userId`, `roleId`, `permissionId`).

---

## 2. Index Strategy

### Findings & Observations
- **Redundant Indexes**: In [user.entity.ts](file:///d:/RealEstatePlatform/src/core/auth/entities/user.entity.ts) and [role.entity.ts](file:///d:/RealEstatePlatform/src/core/auth/entities/role.entity.ts), columns with `unique: true` (e.g., `email`, `phone`, `name`, `code`) are also decorated with `@Index()`. In PostgreSQL, TypeORM's `unique: true` automatically creates a unique B-Tree index. Adding `@Index()` is redundant and can cause duplicate index generation.
- **Missing Critical Indexes on Tokens**: 
  - In [refresh-token.entity.ts](file:///d:/RealEstatePlatform/src/core/auth/entities/refresh-token.entity.ts), `tokenHash` is queried on every token refresh request but does **not** have an index. This will result in full-table scans.
  - In [password-reset.entity.ts](file:///d:/RealEstatePlatform/src/core/auth/entities/password-reset.entity.ts), `tokenHash` is queried on every reset submission but lacks an index.
- **Missing Join Table Inverse Indexes**:
  - In [user-role.entity.ts](file:///d:/RealEstatePlatform/src/core/auth/entities/user-role.entity.ts), there is a composite index on `['userId', 'roleId']`. However, querying "find all users with a specific role" (filtering by `roleId`) cannot utilize this composite index efficiently. An index on `roleId` alone is missing.
  - In [role-permission.entity.ts](file:///d:/RealEstatePlatform/src/core/auth/entities/role-permission.entity.ts), there is a composite index on `['roleId', 'permissionId']`. An index on `permissionId` alone is missing to optimize querying roles by permission.
- **Missing Composite Indexes on Audit/Logs**:
  - In [audit-event.entity.ts](file:///d:/RealEstatePlatform/src/core/auth/entities/audit-event.entity.ts), we frequently query events filtered by a specific entity (e.g., `entityType` and `entityId`). A composite index on `['entityType', 'entityId']` is missing.
  - In [login-history.entity.ts](file:///d:/RealEstatePlatform/src/core/auth/entities/login-history.entity.ts), searching by `email` and `attemptedAt` for rate limiting/brute force check needs index coverage.

### Approved Optimization: Partial Unique Indexes
To prevent soft-deleted records from blocking the creation of new records with the same unique keys, PostgreSQL partial unique indexes must be defined using a `WHERE deleted_at IS NULL` clause.

The following custom partial indexes will be implemented:
1. **Users**:
   - `idx_users_email_active` -> `email` WHERE `deleted_at IS NULL`
   - `idx_users_phone_active` -> `phone` WHERE `deleted_at IS NULL`
2. **Roles**:
   - `idx_roles_name_active` -> `name` WHERE `deleted_at IS NULL`
   - `idx_roles_code_active` -> `code` WHERE `deleted_at IS NULL`
3. **Permissions**:
   - `idx_permissions_resource_action_active` -> `['resource', 'action']` WHERE `deleted_at IS NULL`

---

## 3. Foreign Keys & Referential Integrity

### Findings & Observations
- **Cascade Deletion Behavior**:
  - Transient/session data tables ([refresh-token.entity.ts](file:///d:/RealEstatePlatform/src/core/auth/entities/refresh-token.entity.ts), [user-session.entity.ts](file:///d:/RealEstatePlatform/src/core/auth/entities/user-session.entity.ts), [password-reset.entity.ts](file:///d:/RealEstatePlatform/src/core/auth/entities/password-reset.entity.ts)) define foreign keys referencing `User` with `onDelete: 'CASCADE'`.
  - Join tables (`user_roles`, `role_permissions`) also use `onDelete: 'CASCADE'` for their relationships.
  - Logging/auditing tables ([login-history.entity.ts](file:///d:/RealEstatePlatform/src/core/auth/entities/login-history.entity.ts), [audit-event.entity.ts](file:///d:/RealEstatePlatform/src/core/auth/entities/audit-event.entity.ts)) correctly use `onDelete: 'SET NULL'` (and the fields are nullable), ensuring that if a user is physically purged, the historical audit trail is preserved.
- **Soft Delete and Cascading Gaps**:
  - Since `User`, `Role`, and `Permission` use TypeORM `@DeleteDateColumn` (soft delete), physical `DELETE` queries are not issued when deleting a user/role.
  - As a result, the database-level `ON DELETE CASCADE` triggers **will not fire**. Join rows in `user_roles` and `role_permissions`, and active sessions/tokens, will remain in the database.
  - **Decision Matrix Alignment**: Join tables `user_roles` and `role_permissions` will remain hard-delete. Active relations must be filtered out at the application/repository query level (e.g., filtering out records linked to soft-deleted Users or Roles using `INNER JOIN` and checking `deletedAt IS NULL`).

---

## 4. Soft Delete Strategy

### Findings & Observations
- **Core Entities Covered**: `User`, `Role`, and `Permission` all implement `@DeleteDateColumn` (`deletedAt`).
- **Join Tables Excluded**: Aligned with the approved architecture, join tables `user_roles` and `role_permissions` do not have soft-delete columns. They are subject to hard deletes when relations are explicitly removed, and soft-delete propagation is managed by repository logic.
- **Token/Session Tables Excluded**: Tokens and sessions do not use soft delete. They are physically deleted or updated with states (e.g., `isRevoked: true`, `status: SessionStatus.REVOKED`). This is correct.

---

## 5. Audit Requirements

### Findings & Observations
- **Timestamps**: All entities implement standard timestamp columns (`createdAt`, `updatedAt`, `deletedAt`, or table-specific creation dates).
- **Relational vs. Document Audit Dual-Store**:
  - PostgreSQL [audit-event.entity.ts](file:///d:/RealEstatePlatform/src/core/auth/entities/audit-event.entity.ts) exists alongside MongoDB's `audit_logs` collection.
  - **Design Strategy**: PostgreSQL handles transactional, strongly consistent security events (e.g., login success/failure, role assignment changes, privilege modification) that require tight referential integrity with the `users` table. MongoDB is reserved for unstructured, high-volume state snapshots (such as full JSON payloads, OCR dumps, and request body archives).

---

## 6. Entity-by-Entity Review Detail

### 6.1 User ([user.entity.ts](file:///d:/RealEstatePlatform/src/core/auth/entities/user.entity.ts))
*   **Naming**: Plural table `'users'`. Column camelCase to snake_case mapping is required.
*   **Indexes**: Redundant index on unique `email`/`phone`. Lack of index naming.
*   **Soft Delete**: Fully supported.
*   **Gaps**:
    - Missing partial unique indexes for `email` and `phone`.
    - No direct relationship or column for `branchId`. Since `PROJECT_CONTEXT.md` specifies multi-branch tagging, users must be associated with branches. We need to define how users map to branches (e.g., a many-to-many relationship or direct `branchId` column on `User` entity).

### 6.2 Role ([role.entity.ts](file:///d:/RealEstatePlatform/src/core/auth/entities/role.entity.ts))
*   **Naming**: Plural table `'roles'`.
*   **Indexes**: Redundant index on unique `name`/`code`.
*   **Gaps**:
    - Missing partial unique indexes for `name` and `code`.
    - `branchId` column exists but lacks a B-Tree index, which will degrade performance when querying roles scoped to a specific branch.
    - No `@ManyToOne` relation defined for `branchId` (waiting on Branch entity implementation).

### 6.3 Permission ([permission.entity.ts](file:///d:/RealEstatePlatform/src/core/auth/entities/permission.entity.ts))
*   **Naming**: Plural table `'permissions'`.
*   **Indexes**: Unique composite index on `['resource', 'action']` is present.
*   **Gaps**:
    - Composite unique index needs to be partial (`deleted_at IS NULL`) to avoid conflicts with soft-deleted catalog items.

### 6.4 UserRole ([user-role.entity.ts](file:///d:/RealEstatePlatform/src/core/auth/entities/user-role.entity.ts))
*   **Naming**: Plural table `'user_roles'`.
*   **Indexes**: Unique composite index on `['userId', 'roleId']`.
*   **Gaps**:
    - Missing single-column B-Tree index on `roleId` for fast reverse queries.

### 6.5 RolePermission ([role-permission.entity.ts](file:///d:/RealEstatePlatform/src/core/auth/entities/role-permission.entity.ts))
*   **Naming**: Plural table `'role_permissions'`.
*   **Indexes**: Unique composite index on `['roleId', 'permissionId']`.
*   **Gaps**:
    - Missing single-column B-Tree index on `permissionId` for fast reverse queries.

### 6.6 RefreshToken ([refresh-token.entity.ts](file:///d:/RealEstatePlatform/src/core/auth/entities/refresh-token.entity.ts))
*   **Naming**: Plural table `'refresh_tokens'`.
*   **Indexes**: Index on `userId` is present.
*   **Gaps**:
    - **CRITICAL**: No index on `tokenHash`, causing sequential scans during token validation.
    - Suggest adding a partial index for active tokens: `isRevoked = false AND expiresAt > NOW()`.

### 6.7 UserSession ([user-session.entity.ts](file:///d:/RealEstatePlatform/src/core/auth/entities/user-session.entity.ts))
*   **Naming**: Plural table `'user_sessions'`.
*   **Indexes**: Index on `userId` is present.
*   **Gaps**:
    - Missing index on `expiresAt` (important for token/session cleanup cron tasks).
    - Missing composite index on `['userId', 'status']` to optimize fetching a user's active sessions.

### 6.8 PasswordReset ([password-reset.entity.ts](file:///d:/RealEstatePlatform/src/core/auth/entities/password-reset.entity.ts))
*   **Naming**: Plural table `'password_resets'`.
*   **Indexes**: Index on `userId` is present.
*   **Gaps**:
    - **CRITICAL**: No index on `tokenHash`, causing database slowness when validating reset tokens.

### 6.9 LoginHistory ([login-history.entity.ts](file:///d:/RealEstatePlatform/src/core/auth/entities/login-history.entity.ts))
*   **Naming**: Singular table `'login_history'`. Needs to be pluralized to `'login_histories'`.
*   **Indexes**: Index on `userId` is present.
*   **Gaps**:
    - Missing index on `email` and `attemptedAt` to facilitate brute-force detection queries.
    - Needs table partitioning strategies under high load.

### 6.10 AuditEvent ([audit-event.entity.ts](file:///d:/RealEstatePlatform/src/core/auth/entities/audit-event.entity.ts))
*   **Naming**: Plural table `'audit_events'`.
*   **Indexes**: Index on `userId` and `eventType` is present.
*   **Gaps**:
    - Missing composite index on `['entityType', 'entityId']` to speed up audit trails for specific resource records.
    - Missing index on `createdAt` for time-range lookups and partitioning.

---

## 7. Actionable Remediation Roadmap (Phase A - Step 1.2)

Upon approval of this review, and prior to completing the services and controller implementations, we will execute the following schema adjustments:

1.  **Pluralize Table Name**: Change `@Entity('login_history')` to `@Entity('login_histories')` in [login-history.entity.ts](file:///d:/RealEstatePlatform/src/core/auth/entities/login-history.entity.ts).
2.  **Add Token Indexes**:
    - Add unique index on `RefreshToken.tokenHash`.
    - Add unique index on `PasswordReset.tokenHash`.
3.  **Add Inverse Relation Indexes**:
    - Add index on `UserRole.roleId`.
    - Add index on `RolePermission.permissionId`.
4.  **Add Query Support Indexes**:
    - Add index on `Role.branchId`.
    - Add composite index on `UserSession.userId` + `UserSession.status`.
    - Add index on `UserSession.expiresAt`.
    - Add composite index on `AuditEvent.entityType` + `AuditEvent.entityId`.
    - Add index on `AuditEvent.createdAt`.
    - Add composite index on `LoginHistory.email` + `LoginHistory.attemptedAt`.
5.  **Implement PostgreSQL Partial Unique Indexes**:
    - Replace default unique columns with partial indexes using `{ unique: true, where: 'deleted_at IS NULL' }` in TypeORM.
