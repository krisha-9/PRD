# Unified Real Estate Monolith - PROJECT_CONTEXT

This document defines the system boundaries, multi-tenant partition rules, and transaction boundaries for the Unified Real Estate Monolith backend.

---

## 1. System Scope & Boundaries

The Unified Real Estate Monolith backend operates as a single-process REST API service.

- **Backend Only Boundary:** Frontend interfaces (React, Next.js) and mobile clients (React Native) are strictly separated. The monolith communicates exclusively via JSON HTTP/REST endpoints and event streams.
- **Microservices Out-of-Scope:** Distributed architectures, service meshes, and event brokers (like Kafka/RabbitMQ) are excluded. BullMQ + Redis handles local asynchronous background processes.

---

## 2. Bounded Context Mappings

### 🔑 Authentication & Access Control (auth, users, roles, permissions, branches)
- **Rules:**
  - Standard identity actions (Login, Logout, Reset Password, MFA verification).
  - RBAC checks validate static actions (e.g. `inventory:block`, `finance:verify`) linked to dynamic Roles.
  - Multi-branch tagging tags user scopes and filters resource queries.

### 📈 CRM (crm)
- **Sub-domains:** `leads`, `lead-notes`, `lead-activities`, `lead-assignment`, `followups`, `site-visits`.
- **Rules:**
  - Coordinates routing rules (Round Robin) to distribute leads to sales managers.
  - Decomposes communication outputs to `notifications` module. Contains no raw email/SMS sending logic.

### 🏢 Property Inventory (inventory)
- **Sub-domains:** `projects`, `towers`, `floors`, `units`, `pricing`.
- **Rules:**
  - Units availability status (`AVAILABLE`, `RESERVED`, `SOLD`, `BLOCKED`) is stored as a direct enum property field on the Unit entity.
  - Calculated pricing computes base costs, Preferential Location Charges (PLC), and floor rise coefficients.

### 📅 Booking Management (booking)
- **Sub-domains:** `bookings`, `reservations`, `allotments`, `agreements`, `customers`.
- **Rules:**
  - Reservations trigger a Redis TTL of 48 hours. If agreements aren't signed within the limit, the reservation is cancelled and released.

### 💰 Finance & Transaction Verification (finance)
- **Sub-domains:** `transactions`, `conversion-rules`, `payments`, `installments`, `ledgers`, `invoices`, `collections`.
- **Rules:**
  - High-security transactions require re-validating headers (`x-verification-password`).
  - Cash and White recordings are stored as property fields on the Transaction entity.
  - Audits cash conversion rules actions to prevent administrative fraud.

### 🛡️ Audit (audit)
- **Rules:**
  - Writes system state snapshots to MongoDB. The audit database is append-only.

### ✉️ Notifications (notifications)
- **Sub-domains:** `whatsapp`, `sms`, `email`, `push`.
- **Rules:**
  - Receives templated alerts payloads and routes them to external gateway integrations.

### 🤖 AI (ai)
- **Sub-domains:** `providers`, `crm`, `prompts`, `workflows`, `evaluations`, `services`.
- **Rules:**
  - Coordinates document analysis workflows (AWS Textract + LLMs) and CRM predictions/scores.

### 📊 Reports (reports)
- **Rules:**
  - Dedicated global reports module compiling CRM conversion summaries, project inventory sales charts, and financial ledgers exports.

---

## 3. Multi-Tenant Partitioning Strategy

1. **Relational Database (PostgreSQL):** Isolation is achieved using PostgreSQL Schemas (one schema per tenant). Connection pools route queries dynamically based on `x-tenant-id` HTTP headers. Enforced through `src/core/database-connections/`.
2. **NoSQL Database (MongoDB):** Enforcement uses a required `tenantId` field on all documents, secured with compound indices.
3. **Caching Layer (Redis):** Prefixes cache keys using `tenant:{tenantId}:{module}:{key}`.
