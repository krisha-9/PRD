# Database Schema & Data Models

This document defines the data models for the Real Estate Modular Monolith.
*   **Primary Store (Transactional):** PostgreSQL (relational model with dynamic tenant-scoped schemas).
*   **Secondary Store (AI, Auditing, Chats, OCR outputs):** MongoDB (document model).
*   **In-Memory Store (Queues, session cache, reservation locks):** Redis.

---

## 1. Relational Database Schema (PostgreSQL)

```mermaid
erDiagram
    TENANTS ||--o{ ORGANIZATIONS : owns
    ORGANIZATIONS ||--o{ BRANCHES : has
    BRANCHES ||--o{ USERS : employs
    TENANTS ||--o{ LEADS : owns
    LEADS ||--o{ LEAD_ACTIVITIES : logs
    PROJECTS ||--o{ TOWERS : contains
    TOWERS ||--o{ FLOORS : contains
    FLOORS ||--o{ UNITS : contains
    UNITS ||--o{ BOOKINGS : books
    BOOKINGS ||--o{ TRANSACTIONS : pays
    TRANSACTIONS ||--o{ JOURNAL_ENTRIES : creates
```

### Core Tenants & Users
*   **`tenants`**
    *   `id` UUID PRIMARY KEY
    *   `name` VARCHAR(150) NOT NULL
    *   `domain` VARCHAR(100) UNIQUE
    *   `created_at` TIMESTAMPTZ DEFAULT NOW()
*   **`branches`**
    *   `id` UUID PRIMARY KEY
    *   `tenant_id` UUID REFERENCES tenants(id)
    *   `name` VARCHAR(100) NOT NULL
    *   `city` VARCHAR(100)
*   **`users`**
    *   `id` UUID PRIMARY KEY
    *   `tenant_id` UUID REFERENCES tenants(id)
    *   `email` VARCHAR(150) UNIQUE NOT NULL
    *   `password_hash` VARCHAR(255) NOT NULL
    *   `name` VARCHAR(100) NOT NULL
    *   `mfa_secret` VARCHAR(128)
    *   `is_mfa_enabled` BOOLEAN DEFAULT FALSE

### CRM Pipeline
*   **`leads`**
    *   `id` UUID PRIMARY KEY
    *   `tenant_id` UUID REFERENCES tenants(id)
    *   `branch_id` UUID REFERENCES branches(id)
    *   `first_name` VARCHAR(50) NOT NULL
    *   `last_name` VARCHAR(50)
    *   `email` VARCHAR(150)
    *   `phone` VARCHAR(30) NOT NULL
    *   `status` VARCHAR(30) DEFAULT 'NEW' -- NEW, CONTACTED, SITE_VISIT_SCHEDULED, SITE_VISIT_COMPLETED, BOOKED, LOST
    *   `ai_score` NUMERIC(5,2) DEFAULT 0.00
    *   `assigned_user_id` UUID REFERENCES users(id)
    *   `created_at` TIMESTAMPTZ DEFAULT NOW()
*   **`lead_activities`**
    *   `id` UUID PRIMARY KEY
    *   `lead_id` UUID REFERENCES leads(id)
    *   `type` VARCHAR(30) -- CALL, EMAIL, SITE_VISIT, NOTE
    *   `notes` TEXT
    *   `created_by` UUID REFERENCES users(id)
    *   `created_at` TIMESTAMPTZ DEFAULT NOW()

### Property Inventory
*   **`projects`**
    *   `id` UUID PRIMARY KEY
    *   `tenant_id` UUID REFERENCES tenants(id)
    *   `name` VARCHAR(150) NOT NULL
    *   `latitude` NUMERIC(10, 8), `longitude` NUMERIC(11, 8)
*   **`towers`**
    *   `id` UUID PRIMARY KEY
    *   `project_id` UUID REFERENCES projects(id)
    *   `name` VARCHAR(50) NOT NULL
*   **`units`**
    *   `id` UUID PRIMARY KEY
    *   `tower_id` UUID REFERENCES towers(id)
    *   `unit_number` VARCHAR(20) NOT NULL
    *   `floor` INT NOT NULL
    *   `status` VARCHAR(20) DEFAULT 'AVAILABLE' -- AVAILABLE, RESERVED, BLOCKED, SOLD
    *   `base_price` NUMERIC(15, 2) NOT NULL
    *   `embedding` vector(1536) -- pgvector for search recommendations

### Secure Finance & Ledger (Double-Entry Model)
*   **`accounts`**
    *   `id` UUID PRIMARY KEY
    *   `tenant_id` UUID REFERENCES tenants(id)
    *   `code` VARCHAR(50) NOT NULL -- Asset, Liability, Equity, Revenue, Expense
    *   `name` VARCHAR(100) NOT NULL
    *   `balance` NUMERIC(15, 2) DEFAULT 0.00
*   **`transactions`** (Master Record)
    *   `id` UUID PRIMARY KEY
    *   `tenant_id` UUID REFERENCES tenants(id)
    *   `booking_id` UUID -- NULL if general expense
    *   `amount` NUMERIC(15, 2) NOT NULL
    *   `payment_type` VARCHAR(10) NOT NULL -- 'WHITE' | 'CASH'
    *   `reference_number` VARCHAR(100)
    *   `created_by` UUID REFERENCES users(id)
    *   `created_at` TIMESTAMPTZ DEFAULT NOW()
*   **`journal_entries`** (Immutable Double-Entry Ledger Ledger)
    *   `id` UUID PRIMARY KEY
    *   `transaction_id` UUID REFERENCES transactions(id)
    *   `account_id` UUID REFERENCES accounts(id)
    *   `type` VARCHAR(10) NOT NULL -- 'DEBIT' | 'CREDIT'
    *   `amount` NUMERIC(15, 2) NOT NULL
    *   `row_hash` VARCHAR(64) NOT NULL -- HMAC checking record integrity

---

## 2. PostgreSQL Custom Indexes, Functions & Triggers

### Database Indexes for Speed & Tenancy
```sql
-- Tenancy compound index for fast tenant query filters
CREATE INDEX idx_leads_tenant_status ON leads (tenant_id, status);
CREATE INDEX idx_units_status_price ON units (status, base_price);

-- Vector index for fast AI-driven property searches
CREATE INDEX idx_units_embedding ON units USING hnsw (embedding vector_cosine_ops);
```

### Immutable Security Trigger (Prevent deletion on Financial Ledgers)
```sql
CREATE OR REPLACE FUNCTION prevent_finance_delete_or_update()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'Updates and Deletions are forbidden on double-entry financial journals.';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_immutable_journal
BEFORE UPDATE OR DELETE ON journal_entries
FOR EACH ROW EXECUTE FUNCTION prevent_finance_delete_or_update();
```

---

## 3. Unstructured / Document Model Schema (MongoDB)

MongoDB holds files OCR analysis, communication transcripts, chat histories, and platform access logs.

### Collection: `audit_logs`
```json
{
  "_id": "ObjectId",
  "tenantId": "String (UUID)",
  "userId": "String (UUID)",
  "ipAddress": "String",
  "deviceFingerprint": "String",
  "action": "CREATE_TRANSACTION",
  "payload": {
    "transactionId": "uuid-1234",
    "amount": 500000,
    "accounts": ["debit-acc", "credit-acc"]
  },
  "timestamp": "ISODate"
}
```

### Collection: `legal_document_metadata`
```json
{
  "_id": "ObjectId",
  "documentId": "String (UUID)",
  "tenantId": "String (UUID)",
  "rawTextOCR": "Full text of scanning here...",
  "aiAnalysis": {
    "missingSignatures": ["Page 4"],
    "nameMismatchDetails": "Owner registered as John Smith, contract names Johnny Smith",
    "reraRegistrationValid": true,
    "confidenceScore": 0.94
  },
  "uploadedAt": "ISODate"
}
```

### Collection: `ai_chat_histories`
```json
{
  "_id": "ObjectId",
  "sessionId": "String",
  "userId": "String (UUID)",
  "messages": [
    { "role": "user", "content": "Show me unit 203 details.", "timestamp": "ISODate" },
    { "role": "assistant", "content": "Unit 203 in Green Tower is a 3BHK...", "timestamp": "ISODate" }
  ]
}
```
