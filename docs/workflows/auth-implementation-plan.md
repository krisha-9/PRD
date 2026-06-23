# Authentication Module Implementation Plan

This document details the step-by-step implementation roadmap for the Authentication and Authorization module.

---

## 1. Core Purpose

To organize the development and verification lifecycle of the Identity layer, ensuring security controls, test coverage, and schemas are implemented incrementally.

---

## 2. Implementation Stages

The module will be developed in 8 chronological stages. Each stage must build, compile, and pass verification before moving to the next.

### Stage 1: Users Domain
- Create `User` database entity and TypeORM repository.
- Implement user registration (self-service for customers, administrative invitations for employees) and password setup.
- Add password validation checks (complexity, length, history check constraints).

### Stage 2: Roles Module
- Create `Role` and `UserRole` entities.
- Implement administrative role assignment APIs.
- Build integration tests to map users to roles.

### Stage 3: Permissions Layer
- Create `Permission` and `RolePermission` entities.
- Implement dynamic permission loading mechanisms.
- Build `PermissionsGuard` in NestJS to read permissions and evaluate resource scopes (e.g. `bookings:approve`).
- Setup Redis caching layers to store user permissions mapping on login.

### Stage 4: JWT & Token Services
- Implement `JwtService` and strategies (`LocalStrategy`, `JwtStrategy`).
- Build token generation services (stateless Access Token, database-tracked Refresh Token).
- Configure token rotation and automatic reuse detection routines.

### Stage 5: Active Sessions Management
- Create `UserSession` entity and tracking service.
- Extract device details, IP address, and browser data from incoming request headers.
- Implement session inspection APIs and forced logout/revocation endpoints.

### Stage 6: Password Reset Workflows
- Create `PasswordReset` token schema.
- Implement password reset request APIs (OTP generation/email links).
- Secure the password reset consumption endpoint.

### Stage 7: Audit Logging Integration
- Create `AuditEvent` and `LoginHistory` schemas.
- Implement a NestJS logging interceptor or service to record all authentication, role changes, and session events.

### Stage 8: Swagger API Documentation
- Annotate all endpoints, DTO models, and exception responses with `@nestjs/swagger` decorators.
- Document permissions required to invoke each endpoint in route headers.

---

## 3. Scorecard Parameters

### A. Purpose
To layout a structured roadmap to minimize integration bugs during coding.

### B. Design Decisions
- **Stage Isolation**: Complete each stage's database entity, service logic, controller endpoints, and tests before starting subsequent stages.
- **Winston for Auditing**: Ensure audit log writes are routed through dedicated services rather than direct, un-monitored SQL insert commands.

### C. Alternatives Considered
- *Monolithic Implementation*: Writing users, roles, JWT, and session services all at once. Rejected because testing complex authorization guards without stable user/role tables leads to difficult debugging cycles.

### D. Tradeoffs
- A phased stage approach takes slightly longer to prepare but ensures higher quality and less debugging overhead.

### E. Risks
- Integrating Redis caching before the DB queries are stable can introduce cache-coherency bugs. Mitigation: Keep caching disabled in local unit tests and enable it in staging.

### F. Future Scalability Considerations
- Modular service design allows swapping database engines (e.g. moving logs to Mongo) later without rewriting controllers or strategies.
