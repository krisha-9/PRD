# Authentication Domain Analysis

This document provides a comprehensive domain analysis of the Authentication and Authorization system for the Real Estate ERP + CRM platform.

---

## 1. Core Purpose

The Authentication and Authorization system is designed to provide secure, scalable, and audit-logged access management for two distinct user pools (Internal Employees and External Users) across desktop web and mobile platforms. It establishes the foundations for multi-tenancy, granular approval workflows, and device-aware sessions.

---

## 2. Authentication & Authorization Flows

### A. Authentication flow
```mermaid
sequenceDiagram
    actor Client as User Client (Web/Mobile)
    participant Gateway as API Gateway / Main Router
    participant Auth as AuthModule / Service
    participant DB as Postgres/Redis Databases

    Client->>Gateway: POST /api/v1/auth/login (Credentials + Device Fingerprint)
    Gateway->>Auth: Validate Credentials & Fingerprint
    Auth->>DB: Check User status, verify hash (bcrypt)
    alt Credentials Invalid
        DB-->>Auth: Fail
        Auth-->>Client: 401 Unauthorized (Log failure, increment throttle counter)
    else Credentials Valid
        DB-->>Auth: Success
        Auth->>DB: Create UserSession & RefreshToken record
        Auth->>Auth: Generate stateless Access Token & tracked Refresh Token
        Auth-->>Client: HTTP 200 (Access Token in Body, Refresh Token in HttpOnly Cookie)
    end
```

### B. Authorization Flow
1. **Stateless Access Token Verification**: Access Token signature verified in `JwtAuthGuard`. If valid, attaches user context (`Req.user`) containing User ID, Role IDs, and Tenant (Branch/Organization) context.
2. **Dynamic RBAC Guard**: `PermissionsGuard` retrieves permissions assigned to user's roles from cache (Redis) or DB. Checks if the requested endpoint scope (e.g. `Approve`, `Verify`, `Export`) matches the permission registry.
3. **Multi-Tenancy Guard**: Restricts access based on Organization/Branch context. If user attempts to edit a unit belonging to Branch B, but user only has access to Branch A, request returns a `403 Forbidden` response.

---

## 3. Actor Access Flow Designs

### A. Internal Employees
- **Actor Categories**: Super Admin, Admin, Sales, CRM, Finance, Legal, Construction, Property Management.
- **Access Flow**: Integrated via secure login, optionally delegating to Single Sign-On (SSO) or Active Directory (future readiness). Requires corporate network or MFA validation for administrative privileges. Role mapping dictates administrative capabilities.

### B. External Users (Customers)
- **Actor Categories**: Buyers, renters, prospective leads.
- **Access Flow**: Self-registration/OTP verification flows. Access is limited strictly to personal profiles, invoices, agreement documents, and construction updates. Containment context restricts queries by `UserSession.userId === Entity.customerId`.

### C. Brokers / Channel Partners
- **Actor Categories**: Independent brokers, real estate agencies.
- **Access Flow**: Verified agent login. They can submit leads, check commission rules, view inventory availability flags, and manage their assigned deals.

---

## 4. Lifecycle Analyses

### A. User Lifecycle
- `PENDING_VERIFICATION` (created via registration/invite) -> `ACTIVE` (activated via password setup/verification).
- `SUSPENDED` (blocked due to security locks or employee offboarding) -> `DEACTIVATED` (archived state).

### B. Session Lifecycle
- Created on login (user agent and fingerprint recorded) -> Updated on activity (sliding expiration updates `lastActivity`) -> Terminated on logout or revoked.

### C. Token Lifecycle
- **Access Token**: Stateless, short-lived (e.g. 15 minutes), cannot be revoked individually, expires automatically.
- **Refresh Token**: Stateful, database-tracked, long-lived (e.g. 7 days), subject to token rotation on renewal, immediately revocable.

### D. Password Lifecycle
- Enforced password complexity rules. Store history hashes to prevent reuse of last 5 passwords. Expire passwords every 90 days for employees.

---

## 5. Multi-Tenancy Preparation

Even though multi-tenancy is deferred, the schema is built future-ready:
- **Organization Entity**: Represents the corporate parent tenant.
- **Branch Entity**: Mapped under organizations (1-to-Many).
- **User -> Organization / User -> Branch mappings**:
  - `User` entity has a nullable `organizationId` and an array/join table mapping to allowed `Branch` entities.
  - All domain query scopes (CRM Leads, Finance Ledgers, Bookings) contain `branchId` and `organizationId` properties to enable instant row-level isolation policies.

---

## 6. Scorecard Parameters

### A. Purpose
To detail access patterns, actor behaviors, and state lifecycles to ensure secure authorization partitions between internal staff, brokers, and customers.

### B. Design Decisions
- **Unified Identity Schema**: Use a single User entity mapping to Roles, distinguishing Employees, Customers, and Brokers using separate relation tables/metadata profiles rather than maintaining multiple isolated user tables. This simplifies authorization hooks.
- **Multi-Tenant Scoping**: Force all queries to run through a global tenant wrapper interceptor that appends tenant IDs.

### C. Alternatives Considered
- *Separate Tables for Employees and Customers*: While this keeps Customer logic clean, it makes unified reporting, global search, and cross-actor logging (e.g. CRM audits) extremely complex.
- *Single-Tenant Only Schema*: Leads to massive refactoring database schema costs later. Introducing nullable tenant/branch IDs now incurs near-zero cost.

### D. Tradeoffs
- A unified User schema requires rigorous validation checks on roles to ensure customers cannot accidentally access internal privileges.

### E. Risks
- Improper branch routing in multi-tenant scopes can lead to data leaks between branches. Mitigation: Global NestJS interceptor filters queries.

### F. Future Scalability Considerations
- Reusable APIs: Stateless JWT access tokens enable mobile apps (iOS/Android) and third-party API integrations to authenticate seamlessly.
