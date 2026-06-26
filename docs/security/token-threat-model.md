# Token & Authentication Threat Model

This document maps potential security threats to the Authentication module, defines mitigation strategies, and details remediation protocols.

---

## 1. Threat Matrix & Mitigations

| Threat | Description | Risk | Mitigation Strategy |
| :--- | :--- | :--- | :--- |
| **Token Theft (XSS / CSRF)** | Attackers extract access/refresh tokens from storage or intercept them. | High | - Access tokens are short-lived (15m).<br>- Refresh tokens are stored in secure, `HttpOnly`, `SameSite=Strict`, `Secure` cookies (browser clients) or secure local storage (mobile clients) to prevent XSS readout.<br>- CSRF is mitigated via strict CORS policies and JSON-only requests. |
| **Refresh Token Leak / DB Compromise** | Database is exfiltrated, exposing active refresh tokens. | Critical | - Refresh tokens are stored exclusively as SHA256 hashes in the database.<br>- Leaked hashes cannot be used to forge raw refresh tokens. |
| **Replay Attack / Token Reuse** | Intercepted refresh token is reused to request new access/refresh tokens. | Critical | - **Refresh Token Rotation (RTR)**: Every refresh request invalidates the old token and issues a new pair.<br>- **Replay Detection**: Reusing a revoked token triggers global session/token revocation for the compromised user account. |
| **Session Hijacking** | Attacker intercepts a valid access token and copies user agent/IP headers to spoof requests. | Medium | - **Session Binding**: Access tokens carry a `sessionId` bound to a database session.<br>- **Fingerprint Audits**: `UserSession` logs client IP and user agent. IP address shifts trigger secondary verification. |
| **Credential Stuffing & Brute Force** | Automated dictionary attacks against login endpoints to guess user passwords. | High | - Enforced 12-round BCrypt salt computation slows down guessing attempts.<br>- Strict rate-limiting / IP throttling implemented at the gateway via `ThrottlerModule`. |
| **JWT Secret Rotation Leak** | Compromise of the primary signing secret. | Critical | - Application loads secrets strictly from secure environment variables.<br>- Supports config reload/restart to update signing keys without code modifications. |

---

## 2. Token Family and Replay Attack Response

```mermaid
graph TD
    Request[Incoming Refresh Request T_old] --> Hash[Compute SHA256]
    Hash --> DB{Query DB by Hash}
    DB -->|Not Found| Fail[401 Unauthorized]
    DB -->|Found & Active| Rotate[Issue T_new in same familyId<br>Revoke T_old]
    DB -->|Found & Already Revoked| Replay[Replay Attack Flagged!]
    Replay --> Revoke1[Revoke all tokens in familyId]
    Replay --> Revoke2[Revoke all active sessions for User]
    Replay --> Alert[Log security alert event]
```

### Incident Response Flow:
1. **Detection**: A request presents a refresh token whose stored database record has `isRevoked: true`.
2. **Identification**: The system retrieves the `familyId` and `userId` from the database record.
3. **Remediation**:
   - Mark all refresh tokens belonging to the same `familyId` as revoked.
   - Set all sessions (`UserSession`) belonging to the user as `REVOKED`.
4. **Log event**: Register a high-severity `REPLAY_ATTACK_DETECTED` event in the audit trail.
