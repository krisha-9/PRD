# Security, Role-Based Access Control (RBAC) & Auditing

This document describes the security protocols, permissions matrix, and compliance rules integrated into the Real Estate Monolith backend.

---

## 1. Role-Based Access Control (RBAC) Matrix

Permissions are structured using Resource-Action definitions (e.g., `crm:leads:read`, `finance:ledger:write`).

| Role | Leads | Inventory | Bookings | Ledger | Documents (Legal) | Milestones (Construction) | Audit Logs |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **TenantAdmin** | CRUD | CRUD | CRUD | CRUD | CRUD | CRUD | READ |
| **SalesManager** | CRUD | CRUD | CRUD | READ | - | READ | - |
| **SalesAgent** | CRU | READ | CRU | - | - | - | - |
| **Broker** | CR (Own) | READ | CREATE | - | - | - | - |
| **FinanceManager**| - | READ | READ | CRUD (Approve) | READ | READ | - |
| **FinanceClerk**  | - | - | READ | CREATE | - | - | - |
| **LegalOfficer**  | READ | - | READ | - | CRUD (Approve) | - | - |
| **SiteEngineer**  | - | - | - | - | - | CRUD | - |
| **PropertyManager**| - | READ | - | CREATE | - | - | - |
| **Customer** | - | READ | READ (Own) | - | READ (Own) | READ (Project) | - |

---

## 2. Audit Trail Logging Strategy

To maintain compliance and prevent fraudulent database changes, the system deploys a two-tier auditing structure:

```mermaid
sequenceDiagram
    participant User as Client
    participant API as API Gateway (NestJS)
    participant PG as PostgreSQL
    participant Audit as MongoAudit Queue
    participant DB as MongoDB (Audit Store)

    User->>API: POST /api/v1/finance/transactions
    Note over API: Interceptor catches action<br/>Extracts user, IP, fingerprint
    API->>PG: Insert transaction record
    API->>Audit: Publish Audit Log Job
    API-->>User: Return success response
    Audit->>DB: Write event: USER_LOGGED_TRANSACTION
```

### Ingested Audit Fields
Every mutation endpoint (`POST`, `PATCH`, `DELETE`) is captured by the `AuditLoggingInterceptor` and writes to MongoDB:
1.  **Actor:** `userId`, `tenantId`, `branchId`.
2.  **Context:** `ipAddress` (X-Forwarded-For resolution), `userAgent`, `deviceFingerprint` (collected via client SDK headers).
3.  **Action:** Dynamic string action key (e.g., `BOOKING_CANCELLED`, `LEDGER_ENTRY_POSTED`).
4.  **Payload Diff:** Captured `before` and `after` JSON representations of mutated entities (excluding masked variables).

---

## 3. High-Security Verification (MFA & Password Re-Auth)

For sensitive operations—specifically **refunding down payments, manually blocking units, or posting cash ledger receipts**:
*   **Token Challenge:** The action requires a short-lived `Secure-Action-Token` passed in the `x-verification-token` header.
*   **Verification Flow:**
    ```text
    Client sends request to Secure Endpoint
    --> API catches request and finds no x-verification-token
    --> API returns 403 Challenge ("Re-enter password or MFA code")
    --> User submits password/OTP to /auth/mfa/verify
    --> API returns short-lived Secure-Action-Token (JWT expires in 5 minutes)
    --> Client resubmits original request with x-verification-token header
    --> API verifies signature, processes transaction, and revokes token
    ```

---

## 4. Sensitive Data Protection & Compliance (GDPR/RERA)

To comply with data privacy regulations (e.g., GDPR, CCPA, Local Land Laws):
*   **Data-at-Rest Encryption:** Relational data uses transparent database-level encryption (TDE). S3 objects are encrypted using AWS KMS.
*   **PII Masking:** Social security numbers, tax registry identifiers, and bank account numbers are masked at the NestJS serializer level unless the requesting user holds the `finance:sensitive:read` permission:
    ```typescript
    // Example serialization output:
    {
      "accountNumber": "********5432",
      "taxId": "******98A"
    }
    ```
*   **PII Deletion Flow:** If a customer requests account deletion under GDPR "Right to be Forgotten", lead logs undergo anonymization (replacing names/emails with randomized hashes) to keep historical sales statistics intact without holding personal identifiers.
