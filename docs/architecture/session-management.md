# Session Management Specification

This document details the tracking, verification, revocation, and security alerting workflows for active user sessions.

---

## 1. Core Purpose

To define a secure mechanism for monitoring active user sessions across multiple client environments (web and mobile), enabling administrators to inspect active sessions, trigger remote logouts, and block unauthorized devices.

---

## 2. Session Metadata Tracking

Each active session is recorded inside the `UserSession` table, tracking:
- **Device Fingerprint (`deviceId`)**: A cryptographic hash generated client-side from hardware parameters, browser capabilities, or OS parameters (e.g. mobile UUID).
- **IP Address (`ipAddress`)**: The client IP (IPv4 or IPv6), used for geo-location checks and IP range tracking.
- **User Agent Metadata**: Parsed into `browser` and `os` variables to inspect platform origins.
- **Timestamps**:
  - `createdAt`: Start of the session.
  - `lastActivity`: Updated during token refreshes or operations.
  - `logoutTimestamp`: Set when the session ends.

---

## 3. Operations & Workflows

### A. Multi-Device Login Management
- A single user can log in from multiple devices (e.g., desktop browser, tablet, mobile application).
- Active sessions are identified by querying:
  ```sql
  SELECT * FROM user_sessions WHERE user_id = :userId AND logout_timestamp IS NULL;
  ```
- Clients can request a list of active devices, displaying browser names, IP addresses, and locations.

### B. Session Revocation (Forced Logout)
- Users can revoke a specific session (e.g. "Logout from Safari on Mac").
- **API Action**: `DELETE /api/v1/auth/sessions/:sessionId`
- The system checks ownership, marks `logoutTimestamp = NOW()` in the session table, and invalidates any linked `RefreshToken`.
- Any subsequent request utilizing an access token with this `sid` will fail authorization checks because the guard checks the session's active status.

### C. Suspicious Login Detection
The authentication layer evaluates incoming login attempts for anomalies:
1. **Concurrent Logins**: Detects if logins occur on different devices from remote locations within short timeframes (e.g. login from IP A in Chicago, followed by login from IP B in Tokyo 5 minutes later).
2. **IP Swapping**: If an active session's IP address changes radically during a token refresh operation.
3. **Security Countermeasure**: The system revokes the session, logs out the user, and sends a notification.

---

## 4. Scorecard Parameters

### A. Purpose
To ensure robust user-agent tracking and administrative tools for remote logout capabilities.

### B. Design Decisions
- **Device Fingerprinting**: Implement client-side device hashes (e.g., using FingerprintJS or native mobile IDs) to distinguish devices behind shared corporate NAT gateways.
- **Sliding Expire Updates**: Update the `lastActivity` timestamp to keep track of inactive sessions.

### C. Alternatives Considered
- *In-Memory Session Map (App Server Node)*: Storing sessions in NestJS server node memory. Disastrous for multi-node deployments since requests will fail when routed to different nodes.
- *Redis-Only Sessions*: Store session data as a hash in Redis with a TTL. Rejected because we need to query historical logs and show auditing graphs of old inactive sessions, which requires a persistent database (PostgreSQL).

### D. Tradeoffs
- Updating `lastActivity` on every API request causes massive database write volumes. To avoid this, we only update `lastActivity` during token refresh operations (once every 15 minutes) or bundle write updates through Redis buffers.

### E. Risks
- Database write lock contention on the `UserSession` table under high traffic. Mitigation: Indexes are tailored, updates are grouped.

### F. Future Scalability Considerations
- High write rates can be handled by routing session status checks to a fast cache read (Redis) and syncing updates back to PostgreSQL asynchronously using message queues.
