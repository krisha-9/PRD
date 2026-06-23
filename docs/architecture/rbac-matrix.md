# Dynamic Role-Based Access Control (RBAC) Matrix

This document defines the RBAC matrix and dynamic permission model for the Modular Monolith platform.

---

## 1. Core Purpose

To establish a dynamic, database-driven authorization matrix that scales across multiple departments (Sales, CRM, Finance, Legal, Construction, Property Management) and external actors, ensuring users can only execute authorized operations.

---

## 2. Dynamic RBAC Architecture

Permissions are **not** hardcoded as strings or decorators inside NestJS controllers. Instead:
1. **Permissions Table**: Defines resources (e.g. `bookings`, `discounts`, `leads`, `finance_records`) and operational scopes (`CREATE`, `READ`, `UPDATE`, `DELETE`, `APPROVE`, `REJECT`, `VERIFY`, `ASSIGN`, `EXPORT`, `AUDIT`).
2. **Role-Permission mapping**: Roles map to permissions via a join table.
3. **Caching**: On login, a user's combined permissions set is loaded from PostgreSQL and cached in Redis under `user:permissions:<id>`.
4. **Execution**: NestJS `PermissionsGuard` intercepts requests, fetches permissions from Redis, and resolves them in constant time.

---

## 3. Role-Permission Matrix Matrix (Phase 1 Baseline)

| Role | CRM Leads | Bookings | Discounts | Refunds | Legal Agreements | Construction Records | Properties | Audit Logs |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Super Admin** | ALL | ALL | ALL | ALL | ALL | ALL | ALL | ALL |
| **Admin** | C, R, U, D, E | C, R, U, D, E | C, R, U, D, E | C, R, U, D, E | C, R, U, D, E | C, R, U, D, E | C, R, U, D, E | R, A |
| **Sales Manager** | C, R, U, A, E | C, R, U, E | V, AS | R | R | R | C, R, U, E | - |
| **Sales Executive** | C, R, U | C, R, U | - | - | - | - | R | - |
| **CRM Executive** | C, R, U, AS | R | - | - | - | - | R | - |
| **Finance Manager** | R | R, AS | R, AP, V, RJ | C, R, U, AP, RJ | R, V | R | R | R, A |
| **Finance Executive**| R | R | R, V | C, R, U, V | R | R | R | - |
| **Legal Team** | - | R | - | - | C, R, U, AP, RJ, V | - | R | R, A |
| **Construction Mgr** | - | - | - | - | - | C, R, U, AP, RJ, V | R, V | - |
| **Construction Staff**| - | - | - | - | - | C, R, U, V | R | - |
| **Property Manager** | R | R | - | - | R | R | C, R, U, AS, V | - |
| **Customer** | R (self) | R (self) | - | R (self) | R (self) | R (general) | R (available) | - |
| **Channel Partner** | C, R (own) | R (own) | - | - | - | - | R (available) | - |

*Key to Operations:*
- `C` = CREATE, `R` = READ, `U` = UPDATE, `D` = DELETE, `AP` = APPROVE, `RJ` = REJECT, `V` = VERIFY, `AS` = ASSIGN, `E` = EXPORT, `A` = AUDIT.

---

## 4. Approval Workflows & Custom Operations

This RBAC design moves beyond basic CRUD to support workflow transitions:
- **Discounts/Refunds**: Executives can create a discount request (`CREATE`). The `PermissionsGuard` blocks them from applying it directly. Managers utilize the `APPROVE`/`REJECT` permission scope to validate and commit the change.
- **Verification**: Auditors or Legal verify items (`VERIFY`) to flag compliance checks before final processing.
- **Assignment**: Leads and accounts are routed dynamically by administrators or managers holding the `ASSIGN` permission scope.

---

## 5. Scorecard Parameters

### A. Purpose
To specify role boundaries and dynamic permissions configurations to avoid code modifications when adjusting permission trees.

### B. Design Decisions
- **Dynamic Granularity**: Model permissions at the `resource:action` level (e.g. `bookings:approve`, `leads:export`) rather than generic role levels.
- **Redis Cache Mapping**: Cache resolved permissions on login to prevent database query loads on every HTTP request.

### C. Alternatives Considered
- *Enum-based Static Roles Guard*: Decorating routes with `@Roles('Admin', 'Sales')`. This is simple but fails as soon as role definitions change or custom department mappings are requested.
- *Full ABAC (Attribute-Based Access Control)*: Evaluating runtime rules (e.g., location, time of day). Too complex for Phase 1; dynamic RBAC meets all requirements with lower latency.

### D. Tradeoffs
- Dynamic permissions require database queries during authentication and token refresh operations. This is mitigated by cache storage in Redis.

### E. Risks
- Cache incoherence (updating permissions in DB while user holds an active session cached in Redis). Mitigation: Add cache invalidation triggers on Role/Permission updates.

### F. Future Scalability Considerations
- Dynamic RBAC supports custom roles (e.g. "Regional Sales Lead") simply by inserting new records in the `roles` and `roles_permissions` database tables.
