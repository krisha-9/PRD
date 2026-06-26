# Token Architecture & Security Design

This document details the JWT and session validation lifecycle, Refresh Token Rotation (RTR), and audit/revocation workflows designed for the platform.

---

## 1. Token Lifecycles & Configurations

To balance user convenience with strict security, the system utilizes a dual-token strategy:

### A. Access Token
- **Format**: Stateless JWT.
- **Lifetime**: 15 minutes (`15m`).
- **Signature**: Signed using `JWT_SECRET`.
- **Payload Claims**:
  ```typescript
  export interface JwtPayload {
      sub: string;      // User ID
      email: string;    // User email address
      roles: string[];  // Active role codes (e.g. ['ADMIN'])
      sessionId: string;// Attached Session ID
      userType: string; // Actor category (e.g. 'CUSTOMER', 'INTERNAL')
  }
  ```

### B. Refresh Token
- **Format**: Stateful JWT containing session tracking markers.
- **Lifetime**: 7 days (`7d`).
- **Signature**: Signed using `JWT_REFRESH_SECRET`.
- **Payload Claims**:
  ```typescript
  export interface RefreshTokenPayload {
      sub: string;
      sessionId: string;
      type: 'refresh';
  }
  ```
- **Database Storage**: The refresh token is *never* stored in raw text in the database to prevent token theft in the event of database exfiltration. Instead, a cryptographically secure SHA256 hash of the refresh token signature/string is calculated and stored in the database (`refresh_tokens.tokenHash`).

---

## 2. Refresh Token Rotation (RTR) & Replay Attack Detection

To prevent man-in-the-middle session hijacking, the system implements **Refresh Token Rotation (RTR)** alongside a proactive **Replay Attack Detection** mechanism.

```mermaid
sequenceDiagram
    actor Client as Client Browser/App
    participant App as NestJS Application
    participant DB as PostgreSQL Database

    Client->>App: POST /refresh (Sends Refresh Token T1)
    App->>App: Calculate SHA256(T1)
    App->>DB: Query RefreshToken where hash = SHA256(T1)
    alt Token Not Found
        DB-->>App: Null
        App-->>Client: 401 Unauthorized (Invalid Token)
    else Token Found AND isRevoked == true (Replay Attack)
        DB-->>App: Token (Revoked)
        App->>DB: Revoke all User Sessions & Refresh Tokens
        App-->>Client: 401 Unauthorized (Replay Attack Detected)
    else Token Found AND isRevoked == false (Valid Rotation)
        DB-->>App: Token (Active)
        App->>DB: Mark T1 as revoked (isRevoked = true, revokedAt = NOW)
        App->>App: Generate new Refresh Token T2 & Access Token A2
        App->>DB: Save T2 Hash
        App-->>Client: Return A2 & T2 (Rotation Completed)
    end
```

### Replay Attack Remediation Protocol:
If a client attempts to use a refresh token that has **already been marked as revoked** (`isRevoked: true`), the system flags it as a potential token reuse / replay attack (e.g., a hacker intercepted T1 and is trying to use it after the legitimate client already rotated it to T2).
1. The system immediately revokes all active sessions (`UserSession.status = SessionStatus.REVOKED`) for the associated user.
2. The system revokes all refresh tokens (`RefreshToken.isRevoked = true`) linked to the user.
3. The client receives a `401 Unauthorized` response, forcing the user to re-authenticate with their credentials.

---

## 3. Session Binding & Revocation Flow

All JWT tokens are cryptographically bound to a database-backed session (`UserSession`).

### A. Session Binding
During login, a new `UserSession` is generated. Its `id` is embedded as the `sessionId` claim in both the Access Token and the Refresh Token. This links the stateless tokens directly to a stateful device/session record.

### B. Logout Flow
When a user logs out:
1. The raw refresh token is parsed to extract the `sessionId` and signature.
2. The session record is marked as `REVOKED`.
3. The refresh token record in the database is marked as `isRevoked = true` to prevent any further rotation.

### C. Logout All Devices Flow
To force a global logout (e.g., password change or security alert):
1. The system identifies all `UserSession` records belonging to the user and marks them as `REVOKED`.
2. All `RefreshToken` records belonging to the user are marked as `isRevoked = true` and `revokedAt = NOW()`.
3. Any subsequent request with an access token checking the session ID or attempting a refresh will be rejected.
