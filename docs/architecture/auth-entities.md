# Authentication Entity & Database Schema Design

This document details the relational entity structures, data types, database constraints, indexing strategies, and relationships.

---

## 1. Core Purpose

To establish a normalized, highly performant database schema for identity management, access control, session validation, security checks, and audit logging.

---

## 2. Entity Schemas (PostgreSQL Primary)

### A. User Entity
Represents the core identity.
- **Fields**:
  - `id`: `UUID` (Primary Key, default `uuid_generate_v4()`)
  - `email`: `VARCHAR(255)` (Unique, Not Null)
  - `passwordHash`: `VARCHAR(255)` (Not Null)
  - `firstName`: `VARCHAR(100)` (Not Null)
  - `lastName`: `VARCHAR(100)` (Not Null)
  - `status`: `VARCHAR(50)` (Not Null, default `'PENDING_VERIFICATION'`)
  - `organizationId`: `UUID` (Nullable, Foreign Key mapping to `organizations`)
  - `createdAt`: `TIMESTAMP WITH TIME ZONE` (default `NOW()`)
  - `updatedAt`: `TIMESTAMP WITH TIME ZONE` (default `NOW()`)
- **Indexes**:
  - `idx_users_email` (Unique, B-Tree index on `email`)
  - `idx_users_status` (B-Tree index on `status`)
- **Relationships**:
  - Many-to-Many with `Role` via `UserRole`
  - One-to-Many with `UserSession`
  - One-to-Many with `RefreshToken`

### B. Role Entity
Defines logical groups.
- **Fields**:
  - `id`: `UUID` (Primary Key)
  - `name`: `VARCHAR(100)` (Unique, Not Null, e.g. `'SALES_MANAGER'`)
  - `description`: `VARCHAR(255)` (Nullable)
- **Indexes**:
  - `idx_roles_name` (Unique)

### C. Permission Entity
Defines action scope.
- **Fields**:
  - `id`: `UUID` (Primary Key)
  - `resource`: `VARCHAR(100)` (Not Null, e.g. `'bookings'`)
  - `action`: `VARCHAR(50)` (Not Null, e.g. `'APPROVE'`)
  - `description`: `VARCHAR(255)` (Nullable)
- **Constraints**:
  - Unique Constraint: `(resource, action)`
- **Indexes**:
  - `idx_permissions_resource_action` (B-Tree composite index)

### D. RolePermission Entity (Join Table)
Maps roles to permissions.
- **Fields**:
  - `roleId`: `UUID` (Foreign Key, Cascade Delete)
  - `permissionId`: `UUID` (Foreign Key, Cascade Delete)
- **Constraints**:
  - Composite Primary Key: `(roleId, permissionId)`

### E. UserRole Entity (Join Table)
Maps users to roles.
- **Fields**:
  - `userId`: `UUID` (Foreign Key, Cascade Delete)
  - `roleId`: `UUID` (Foreign Key, Cascade Delete)
- **Constraints**:
  - Composite Primary Key: `(userId, roleId)`

### F. RefreshToken Entity
Tracks token lifecycle.
- **Fields**:
  - `id`: `UUID` (Primary Key)
  - `tokenHash`: `VARCHAR(255)` (Unique, Not Null)
  - `userId`: `UUID` (Foreign Key, Cascade Delete)
  - `expiresAt`: `TIMESTAMP WITH TIME ZONE` (Not Null)
  - `revokedAt`: `TIMESTAMP WITH TIME ZONE` (Nullable)
  - `createdAt`: `TIMESTAMP WITH TIME ZONE` (default `NOW()`)
- **Indexes**:
  - `idx_refresh_tokens_hash` (Hash Index or Unique B-Tree)
  - `idx_refresh_tokens_user` (B-Tree on `userId`)

### G. UserSession Entity
Tracks active user agents.
- **Fields**:
  - `id`: `UUID` (Primary Key)
  - `userId`: `UUID` (Foreign Key, Cascade Delete)
  - `deviceId`: `VARCHAR(255)` (Not Null)
  - `ipAddress`: `VARCHAR(45)` (Not Null)
  - `browser`: `VARCHAR(100)` (Nullable)
  - `os`: `VARCHAR(100)` (Nullable)
  - `lastActivity`: `TIMESTAMP WITH TIME ZONE` (default `NOW()`)
  - `logoutTimestamp`: `TIMESTAMP WITH TIME ZONE` (Nullable)
  - `createdAt`: `TIMESTAMP WITH TIME ZONE` (default `NOW()`)
- **Indexes**:
  - `idx_sessions_user_device` (Composite index on `(userId, deviceId)`)
  - `idx_sessions_last_activity` (B-Tree index)

### H. PasswordReset Entity
Manages tokens.
- **Fields**:
  - `id`: `UUID` (Primary Key)
  - `userId`: `UUID` (Foreign Key, Cascade Delete)
  - `tokenHash`: `VARCHAR(255)` (Not Null)
  - `expiresAt`: `TIMESTAMP WITH TIME ZONE` (Not Null)
  - `usedAt`: `TIMESTAMP WITH TIME ZONE` (Nullable)
  - `createdAt`: `TIMESTAMP WITH TIME ZONE` (default `NOW()`)
- **Indexes**:
  - `idx_password_resets_token` (Unique B-Tree)

### I. LoginHistory Entity
Logs logins.
- **Fields**:
  - `id`: `BIGSERIAL` (Primary Key)
  - `email`: `VARCHAR(255)` (Not Null)
  - `status`: `VARCHAR(50)` (Not Null, e.g. `'SUCCESS'`, `'FAILED_PASSWORD'`)
  - `ipAddress`: `VARCHAR(45)` (Not Null)
  - `userAgent`: `VARCHAR(255)` (Nullable)
  - `timestamp`: `TIMESTAMP WITH TIME ZONE` (default `NOW()`)
- **Indexes**:
  - `idx_login_history_email` (B-Tree)
  - `idx_login_history_timestamp` (B-Tree)

### J. AuditEvent Entity
Chronicles system actions.
- **Fields**:
  - `id`: `UUID` (Primary Key)
  - `userId`: `UUID` (Nullable, mapping to User who performed action)
  - `action`: `VARCHAR(100)` (Not Null, e.g. `'ROLE_ASSIGNMENT'`)
  - `entityName`: `VARCHAR(100)` (Nullable, e.g. `'UserRole'`)
  - `entityId`: `UUID` (Nullable)
  - `oldValues`: `JSONB` (Nullable)
  - `newValues`: `JSONB` (Nullable)
  - `ipAddress`: `VARCHAR(45)` (Nullable)
  - `timestamp`: `TIMESTAMP WITH TIME ZONE` (default `NOW()`)
- **Indexes**:
  - `idx_audit_user` (B-Tree)
  - `idx_audit_action` (B-Tree)
  - `idx_audit_timestamp` (B-Tree index for partitioning)

---

## 3. Scorecard Parameters

### A. Purpose
To provide structured definitions of PostgreSQL schemas to build secure database tables.

### B. Design Decisions
- **UUID Primary Keys**: Protects public IDs from sequential enumeration attacks.
- **JSONB for Audit values**: Allows dynamic storage of audited values without strict schema layouts.

### C. Alternatives Considered
- *MongoDB for Audit Logs*: Considered Mongo for `AuditEvent` due to write volumes. PostgreSQL with partition tables chosen for Phase 1 because keeping transactions and audits inside a single transactional DBMS simplifies initial backups. Moving audit logs to MongoDB remains our target.

### D. Tradeoffs
- JSONB columns require slightly more storage and memory than strict tables, but this is offset by flexibility.

### E. Risks
- Performance bottleneck on `AuditEvent` table under high write traffic. Mitigation: Indexes are limited, table can be partitioned by time.

### F. Future Scalability Considerations
- High write tables (`LoginHistory`, `AuditEvent`) can be partitioned dynamically by range/time-frame to maintain fast query response times.
