# Token Architecture Review

This document audits and reviews the security parameters, rotation policies, and lifecycle management configurations for the platform's authentication token system.

---

## 1. Token Lifecycles & Security Compliance

### A. Access Tokens
- **Lifespan**: 15 minutes (`15m`).
- **State**: Stateless.
- **Claims**: Scoped to the individual session ID (`sessionId`) and includes `userType` to support actor segregation (CUSTOMER, INTERNAL, BROKER) dynamically.
- **Vulnerability Review**: Short lifespan limits window of vulnerability if a token is exfiltrated. Re-validation occurs every 15 minutes against the database session.

### B. Refresh Tokens
- **Lifespan**: 7 days (`7d`).
- **State**: Signed stateful JWT containing a cryptographically random unique identifier (`jti`) and a reference session ID (`sessionId`).
- **Database Hash**: Stored exclusively as a SHA256 signature hash.
- **Vulnerability Review**: Protected against database leaks. Direct access to database records cannot compromise sessions without the client-side private key or signature.

---

## 2. Refresh Token Rotation (RTR) & Replay Defense

- **Rotation Rule**: Every refresh operation invalidates (revokes) the current token and issues a new pair.
- **Token Family Tree (`familyId`)**: Grouping related tokens into a single family allows the system to trace the origin of a session chain.
- **Replay Detection Rule**: If a token with `isRevoked = true` is presented, the system flags a Replay Attack.
  - The entire token family (`familyId`) is instantly invalidated.
  - All active sessions for the user are revoked (`status = SessionStatus.REVOKED`).
  - An audit event (`REFRESH_TOKEN_REPLAY`) is written to notify administrators.

---

## 3. JWT Secret Rotation Strategy

To enable rotating secrets without causing immediate service outages:
1. The system loads secrets from environment variables (`JWT_SECRET` and `JWT_REFRESH_SECRET`).
2. To rotate keys without blocking active sessions:
   - **Deferred Verification**: When a new secret is deployed, access tokens signed with the old secret will fail signature validation, prompting the client to refresh.
   - The refresh token verification uses the refresh secret. If the refresh secret is rotated, all users must re-authenticate (force login).
   - In future phases, we will support dual-secret verification (Primary and Secondary keys) to allow zero-downtime secret rotation.

---

## 4. Security Incident Response Workflow

When a threat is flagged (e.g. brute force, replay attack, user suspension):

```text
Incident Triggered
  --> Call SessionsService.revokeAllSessions(userId)
  --> Call RefreshTokenRepository.update({ userId }, { isRevoked: true })
  --> Write AuditEvent with SECURITY_EVENT and REFRESH_TOKEN_REPLAY action
  --> Flush caching layers
```
This forces all devices connected to the user's account to be logged out immediately.
