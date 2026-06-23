# Database Schema Review

This document audits the normalization, indexing strategies, relationship integrity, and scalability parameters of the authentication database schema.

---

## 1. Core Purpose

To evaluate the PostgreSQL relational schema to ensure fast query responses, proper index usage under load, and database write scalability.

---

## 2. Normalization & Relational Integrity

- **Database Normalization**: The identity schema is structured in Third Normal Form (3NF). Core user parameters, roles, and permissions are normalized, avoiding redundant fields.
- **Cascading Behaviors**:
  - `ON DELETE CASCADE` is set on foreign keys in join tables (`user_roles`, `role_permissions`) and transient sessions (`user_sessions`, `refresh_tokens`, `password_resets`). Removing a user automatically deletes their active sessions, tokens, and role mappings.
- **Data Constraints**:
  - `email` is set to Not Null, lowercase, and Unique.
  - Foreign keys are strictly enforced to prevent orphan session data.

---

## 3. Query Performance & Indexing Strategy

Critical queries are optimized using dedicated B-Tree indices:

1. **Authentication Lookup**:
   - Query: `SELECT * FROM users WHERE email = :email;`
   - Index: `idx_users_email` (Unique, B-Tree). Resolves queries in `O(1)` index seek time.
2. **Session Verification & Refresh**:
   - Query: `SELECT * FROM refresh_tokens WHERE token_hash = :hash AND revoked_at IS NULL;`
   - Index: `idx_refresh_tokens_hash` (Unique, B-Tree). Ensures validation checks do not result in full table scans.
3. **Permissions Lookup**:
   - Query: Fetch all permissions for active User Roles.
   - Optimization: Handled using composite primary keys on `UserRole` and `RolePermission` tables, allowing fast index joins.
4. **Session Activity updates**:
   - Query: `UPDATE user_sessions SET last_activity = NOW() WHERE id = :id;`
   - Index: Primary Key lookup.

---

## 4. Scalability & High-Volume Log Tables

High-write tables (`login_histories` and `audit_events`) present database growth risks over time:
- **Growth Analysis**: A platform with 10,000 active users will generate millions of audit logs and login histories annually.
- **Scalability Strategy**:
  1. **Table Partitioning**: Partition the `audit_events` and `login_histories` tables by calendar ranges (monthly or quarterly partitioning) using PostgreSQL declarative partitioning on the `timestamp` column.
  2. **Active Archiving**: Implement background cron tasks that archive partitions older than 90 days to cold storage (e.g. AWS S3 Glacier) or migrate them to MongoDB.

---

## 5. Scorecard Parameters

### A. Purpose
To review database layouts to avoid performance bottlenecks.

### B. Design Decisions
- **declarative Table Partitioning**: Choose time-series range partitioning for logs from day one to ensure queries on recent actions remain fast.
- **Strict Foreign Keys**: Maintain relational integrity constraints inside the database rather than relying on application code validation checks.

### C. Alternatives Considered
- *Index-Free Logging Tables*: Removing indexes on `audit_events` to increase write speeds. Discarded because administrators must be able to search logs by `userId` and `timestamp` quickly. Index overhead is manageable if table partitioning is applied.

### D. Tradeoffs
- Enforcing cascading deletes puts a slight transactional load on the database when deleting users, but prevents database bloat.

### E. Risks
- Deep nested role joins (`User -> UserRole -> Role -> RolePermission -> Permission`) can cause query degradation under high traffic. Mitigation: Combined permissions lists are cached in Redis.

### F. Future Scalability Considerations
- High-volume transaction operations (such as session updates) can be buffered in Redis and flushed back to PostgreSQL in micro-batches.
