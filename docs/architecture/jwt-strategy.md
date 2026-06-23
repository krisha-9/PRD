# JWT Authentication Strategy & Token Lifecycle

This document defines the architecture, rotation, security mechanics, and invalidation rules for JWT Access and Refresh tokens.

---

## 1. Core Purpose

To detail a secure, stateless authorization scheme coupled with stateful session management to authorize client requests and safely recycle access keys.

---

## 2. JWT Configuration & Token Anatomy

### A. Access Token (Stateless)
- **Lifetime**: 15 minutes (`15m`)
- **Storage**: In-memory (Client state) or secure client cookie.
- **Payload Structure**:
  ```json
  {
    "sub": "user-uuid-here",
    "email": "user@realestate.com",
    "roles": ["SALES_MANAGER", "CRM_EXECUTIVE"],
    "orgId": "org-uuid-here",
    "branches": ["branch-uuid-1", "branch-uuid-2"],
    "sid": "session-uuid-here",
    "iat": 1719150000,
    "exp": 1719150900
  }
  ```

### B. Refresh Token (Stateful & Tracked)
- **Lifetime**: 7 days (`7d`)
- **Storage**: Client browser `HttpOnly`, `Secure`, `SameSite=Strict` cookie.
- **Anatomy**: High-entropy cryptographically secure random string (UUID or random hash). The SHA-256 hash of this string is stored in the database for tracking.

---

## 3. Token Operations & Lifecycle

### A. Token Rotation (Refresh Flow)
```mermaid
sequenceDiagram
    actor Client as User Client
    participant Auth as AuthModule
    participant DB as Postgres/Redis

    Client->>Auth: POST /api/v1/auth/refresh (HttpOnly Cookie: Refresh Token)
    Auth->>DB: Lookup Refresh Token SHA-256 Hash
    alt Token Missing or Revoked
        Auth-->>Client: 401 Unauthorized (Log theft threat alert)
    else Token Valid
        Auth->>DB: Check for reuse (Replay attack detection)
        Auth->>DB: Revoke old Refresh Token & UserSession
        Auth->>DB: Create new Refresh Token & UserSession
        Auth-->>Client: Return new Access Token & HttpOnly cookie
    end
```

### B. Invalidation & Logout Types
1. **Single Device Logout**:
   - Client calls `POST /api/v1/auth/logout`.
   - Payload identifies current session ID (`sid`).
   - Server updates the `UserSession` to set `logoutTimestamp = NOW()` and revokes corresponding database `RefreshToken`.
2. **Logout From All Devices**:
   - Client calls `POST /api/v1/auth/logout/all`.
   - Server queries all active `RefreshToken` and `UserSession` records matching the user's `userId`.
   - Sets `revokedAt = NOW()` on all tokens and sets `logoutTimestamp` on all sessions, terminating access everywhere.

### C. Token Theft Protection (Replay Detection)
- If a client attempts to refresh using a `RefreshToken` that is already marked as `revoked`, the system assumes a theft occurred (a compromise of the cookie).
- **Security Action**: The server immediately invalidates all active sessions and refresh tokens belonging to the user. The user is logged out globally, and an audit warning log is recorded.

---

## 4. Scorecard Parameters

### A. Purpose
To specify token management parameters and safeguard authentication tokens from common web vulnerabilities.

### B. Design Decisions
- **SHA-256 Database Hashing**: Store hashed refresh tokens rather than raw strings to protect sessions in case of a database read replica leak.
- **HttpOnly Cookies**: Protects refresh tokens from XSS-based cookie theft.

### C. Alternatives Considered
- *Stateless JWT Refresh Tokens*: Storing payload inside refresh token and validating signature. Rejected because stateless refresh tokens cannot be revoked instantly if a token is stolen.
- *Redis-Only Sessions*: Storing sessions only in Redis. While fast, persisting refresh logs in PostgreSQL provides better long-term security auditing.

### D. Tradeoffs
- Stateful refresh tokens require a database query on refresh. This is acceptable since token refresh is infrequent (e.g., once every 15 minutes).

### E. Risks
- Database read queries during authentication traffic spikes. Mitigation: Query by indexed `tokenHash` and load session metadata in memory.

### F. Future Scalability Considerations
- Token parsing is stateless; checking access token signatures does not hit the database, making routing and microservices API gateway checks extremely fast.
