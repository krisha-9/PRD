# Authentication Security Review

This document evaluates the security controls, cryptographical standards, and defense mechanisms applied to protect user credentials and sessions.

---

## 1. Core Purpose

To detail security countermeasures against common OWASP web vulnerabilities, credential stuffing attacks, session hijacking, and brute-force attempts.

---

## 2. Security Controls & Defenses

### A. Password Hashing (bcrypt)
- **Algorithm**: bcrypt (Blowfish-based hash function).
- **Work Factor (Rounds)**: `12` rounds (default balance of security and CPU cost). Hashing takes approximately ~250ms, defending against offline dictionary attacks.
- **Constraints**: Password length is limited to a max of 72 bytes (bcrypt native limit) to prevent CPU denial-of-service exhaustion vectors.

### B. Brute-Force & Credential Stuffing Defenses
1. **API Rate Limiting (Throttling)**:
   - Configured via `ThrottlerModule` in NestJS.
   - Max 5 login attempts per email address within a 5-minute window.
2. **Account Lockout Policy**:
   - On 5 consecutive failed login attempts, the `User.status` is set to `LOCKED` for 15 minutes.
   - Lockout records are tracked inside the database to prevent distributed brute-force bypasses.

### C. Session Hijacking Mitigations
- **Cookie Security flags**:
  - `HttpOnly`: Block access to cookies from JavaScript APIs, neutralizing XSS-based token extraction.
  - `Secure`: Ensure cookies are sent exclusively over TLS/HTTPS.
  - `SameSite=Strict`: Block browser cookie dispatch on cross-site requests, mitigating CSRF vectors.
  - `Path=/api/v1/auth/refresh`: Limit refresh token delivery to the refresh API route.

### D. XSS & CSRF Mitigation Strategies
- **XSS Defenses**: Strict Helmet configuration headers, input sanitization via Joi/Class-Validator, and Content Security Policies (CSP).
- **CSRF Defenses**: SameSite browser flags and secure token headers.

### E. Comprehensive Auditing
Every security-sensitive operation is logged in the `AuditEvent` table, capturing:
- Successful logins, logouts, failed login alerts (recording IP and user agent).
- User profile edits (role assignment, permission adjustment, password resets).

---

## 3. Scorecard Parameters

### A. Purpose
To specify security parameters and defense mechanisms to meet enterprise compliance standards.

### B. Design Decisions
- **Bcrypt Work Factor**: Set to 12. Hashing takes a fraction of a second, which is fast enough to ensure low latency for users, but slow enough to render brute-force cracking mathematically infeasible.
- **Strict Cookie Scoping**: Restrict the refresh cookie path to `/api/v1/auth/refresh` to prevent transmitting tokens on standard business resource queries.

### C. Alternatives Considered
- *Argon2id for Password Hashing*: Argon2id is the OWASP recommended password hashing algorithm. However, bcrypt is natively supported and widely used in Node.js modules without requiring native compilation steps. Bcrypt remains our choice for compatibility.
- *IP Whitelisting*: Restricting admin logins to corporate IPs. Discarded as it hinders remote work capabilities; MFA is preferred instead.

### D. Tradeoffs
- A work factor of 12 increases CPU usage during high-density login traffic. Mitigated by load-balancer container scaling and Throttler rate limiting.

### E. Risks
- Denial of Service (DoS) attacks targeted at the `/auth/login` endpoint to trigger bcrypt computations and CPU starvation. Mitigation: Implement CDN-level WAF rules and edge rate-limiting.

### F. Future Scalability Considerations
- Security logging writes are non-blocking. High-volume logs can be exported to cloud-native SIEM tools (e.g. AWS CloudWatch or Elastic Search) to keep database indexes small.
