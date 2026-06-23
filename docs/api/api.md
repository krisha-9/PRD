# REST API Specification (Monolith Gateway)

All APIs follow REST conventions, JSON payloads, and standard HTTP response status codes. Every endpoint requires tenant validation headers:
*   `x-tenant-id`: UUID (Required)
*   `x-branch-id`: UUID (Optional)

---

## 1. Authentication & Identity Management (`/api/v1/auth`, `/api/v1/users`)

### Authentication Endpoints
*   `POST /api/v1/auth/login`
    *   **Description:** Authenticate user and return JWT tokens.
    *   **Body DTO:**
        ```json
        { "email": "user@builder.com", "password": "SecurePassword123" }
        ```
    *   **Response:**
        ```json
        { "accessToken": "jwt...", "refreshToken": "jwt...", "mfaRequired": false }
        ```
*   `POST /api/v1/auth/refresh`
    *   **Body DTO:** `{ "refreshToken": "jwt..." }`
    *   **Response:** `{ "accessToken": "jwt...", "refreshToken": "jwt..." }`
*   `POST /api/v1/auth/mfa/enable`
    *   **Headers:** Bearer Token.
    *   **Response:** `{ "secret": "JBSWY3DPEHPK3PXP", "qrCode": "data:image/png..." }`
*   `POST /api/v1/auth/mfa/verify`
    *   **Body DTO:** `{ "code": "123456" }`
    *   **Response:** `{ "verified": true }`

### Organization & User Management
*   `GET /api/v1/users`
    *   **Query Params:** `page`, `limit`, `roleId`, `branchId`
    *   **Response:** Paginated array of User Objects.
*   `POST /api/v1/users`
    *   **Body DTO:** `{ "email": "new@builder.com", "roleId": "uuid", "branchIds": ["uuid"], "name": "John Doe" }`
*   `GET /api/v1/tenants/settings`
    *   **Response:** `{ "tenantName": "Apex Group", "theme": "dark", "logoUrl": "https://..." }`

---

## 2. CRM (Phase 1 Lead Management) (`/api/v1/crm`)

### Lead Pipeline
*   `GET /api/v1/crm/leads`
    *   **Query Params:** `status` (NEW, CONTACTED, etc.), `ownerId`, `scoreMin`, `search`
*   `POST /api/v1/crm/leads`
    *   **Body DTO:**
        ```json
        {
          "firstName": "Jane",
          "lastName": "Smith",
          "email": "jane@gmail.com",
          "phone": "+1234567890",
          "sourceId": "uuid",
          "projectId": "uuid",
          "budget": 15000000
        }
        ```
*   `PATCH /api/v1/crm/leads/:id/status`
    *   **Body DTO:** `{ "status": "SITE_VISIT_SCHEDULED", "notes": "Customer requested weekend visit." }`
*   `POST /api/v1/crm/leads/:id/activities`
    *   **Description:** Log a phone call, meeting, or email activity.
    *   **Body DTO:** `{ "type": "CALL", "duration": 120, "summary": "Discussed 3BHK unit pricing." }`

### Communications Integration
*   `POST /api/v1/crm/communications/whatsapp`
    *   **Body DTO:** `{ "leadId": "uuid", "templateName": "site_visit_invite", "variables": { "name": "Jane" } }`
*   `POST /api/v1/crm/communications/sms`
    *   **Body DTO:** `{ "leadId": "uuid", "message": "Your site visit is scheduled for tomorrow at 10 AM." }`

---

## 3. Property Inventory Management (`/api/v1/inventory`)

### Inventory Navigation
*   `GET /api/v1/inventory/projects`
    *   **Response:** Array of Real Estate projects, layout details, construction status.
*   `GET /api/v1/inventory/units`
    *   **Query Params:** `projectId`, `towerId`, `status` (AVAILABLE, RESERVED, SOLD), `minPrice`, `maxPrice`
*   `GET /api/v1/inventory/units/:id/pricing`
    *   **Description:** Calculates the customized breakdown price for a unit based on floor rises, PLC (Preferential Location Charges), and active pricing rules.
    *   **Response:**
        ```json
        {
          "unitId": "uuid",
          "basePrice": 12000000,
          "floorRiseCharge": 300000,
          "plcCharge": 500000,
          "gstAmount": 640000,
          "totalCost": 13440000
        }
        ```

### Allotments & Blockings
*   `POST /api/v1/inventory/units/:id/reserve`
    *   **Description:** Reserves a unit for 48 hours. Auto-releases via Redis TTL if booking agreement isn't signed.
    *   **Body DTO:** `{ "customerId": "uuid", "bookingAmountPaid": 100000 }`
*   `POST /api/v1/inventory/units/:id/block`
    *   **Description:** Hard-block a unit by management approval (e.g., builder reserve quota).
    *   **Body DTO:** `{ "reason": "VIP allotment" }`

---

## 4. Bookings & Financials (`/api/v1/bookings`, `/api/v1/finance`)

### Bookings
*   `POST /api/v1/bookings`
    *   **Body DTO:**
        ```json
        {
          "unitId": "uuid",
          "customerId": "uuid",
          "paymentScheduleId": "uuid",
          "agreementSignedDate": "2026-06-23"
        }
        ```

### Finance Transactions (High Security API)
*   `POST /api/v1/finance/transactions`
    *   **Description:** Writes to double-entry ledger. Requires administrative verification.
    *   **Headers:** `x-verification-password` (Requires secure re-validation)
    *   **Body DTO:**
        ```json
        {
          "bookingId": "uuid",
          "amount": 500000,
          "paymentType": "WHITE", // WHITE | CASH
          "paymentMethod": "NEFT",
          "referenceNumber": "TXN987654321",
          "debitAccountId": "uuid",
          "creditAccountId": "uuid"
        }
        ```
    *   **Response:**
        ```json
        {
          "transactionId": "uuid",
          "ledgerRef": "LED-2026-0098",
          "status": "POSTED",
          "auditHash": "sha256-signature-here"
        }
        ```

---

## 5. Legal OCR compliance verification (`/api/v1/legal`)

*   `POST /api/v1/legal/documents/upload`
    *   **Body:** Multipart File Upload (`pdf` or `img`).
    *   **Response:** `{ "documentId": "uuid", "status": "PENDING_OCR" }`
*   `GET /api/v1/legal/documents/:id/compliance-check`
    *   **Description:** Executes AI validation on uploaded property documents, checking for name mismatches, missing signatures, or missing pages.
    *   **Response:**
        ```json
        {
          "documentId": "uuid",
          "reraCompliant": true,
          "ocrVerification": {
            "missingPages": [],
            "missingSignatures": ["Page 4 signature box blank"],
            "nameMismatch": false,
            "surveyNumberMatched": true
          }
        }
        ```

---

## 6. Construction ERP (`/api/v1/construction`)

*   `GET /api/v1/construction/projects/:projectId/milestones`
    *   **Response:** Gantt progress tracking and milestones.
*   `POST /api/v1/construction/progress`
    *   **Description:** Site Engineers update concrete works or slab logs.
    *   **Body DTO:**
        ```json
        {
          "milestoneId": "uuid",
          "completionPercentage": 85,
          "photoUrls": ["https://s3.amazonaws.com/re-private/site-12.jpg"],
          "engineerNotes": "Slab 5 casting completed. Curing in progress."
        }
        ```
*   `POST /api/v1/construction/procurement/orders`
    *   **Body DTO:** `{ "vendorId": "uuid", "items": [{ "materialId": "uuid", "quantity": 1000, "unitPrice": 450 }] }`

---

## 7. AI & Assistants Integration (`/api/v1/ai`)

*   `POST /api/v1/ai/assistants/chat`
    *   **Description:** Interacts with the LangGraph property assistant.
    *   **Body DTO:** `{ "sessionId": "uuid", "message": "Show me 3BHK units facing the pool under 1.5Cr" }`
    *   **Response:** `{ "reply": "I found 3 matching units in Project Apex Green...", "suggestedAction": "SCHEDULE_SITE_VISIT" }`
*   `GET /api/v1/ai/predictions/cashflow`
    *   **Response:** Aggregated future cash inflow predictions based on historical customer installment dates and churn models.
