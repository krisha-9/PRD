# Event-Driven Workflows & Job Queues

This document specifies the asynchronous job structures, event listeners, and blockchain synchronization workflows.

---

## 1. Asynchronous Queue Architecture (BullMQ)

We use **BullMQ** backed by **Redis** to orchestrate background jobs. This separates immediate HTTP cycles from long-running calculations, third-party integrations, and blockchain interactions.

```mermaid
graph LR
    HTTP[NestJS Controller] -->|Push Job| Queue[Redis BullMQ]
    Queue -->|Fetch Job| Worker[Background Worker]
    Worker -->|Sync| AWS[S3 / AWS SES]
    Worker -->|Transaction| Blockchain[Polygon Network]
    Worker -->|Index| ES[Elasticsearch]
```

### Active Queues & Configuration
1.  **`leads-routing`**
    *   **Purpose:** Lead assignment calculations and agent notifications.
    *   **Concurrency:** 10
    *   **Retry Policy:** Exponential backoff (3 retries, base delay 5000ms).
2.  **`notifications`**
    *   **Purpose:** Delivery of Email, SMS, WhatsApp alerts.
    *   **Concurrency:** 50
    *   **Retry Policy:** 5 retries, base delay 2000ms.
3.  **`document-ocr`**
    *   **Purpose:** Deep AI document scanning and validation.
    *   **Concurrency:** 2
    *   **Retry Policy:** 1 retry (fail fast).
4.  **`blockchain-sync`**
    *   **Purpose:** Registering booking agreements hashes onto Polygon L2.
    *   **Concurrency:** 1 (Strict ordering required to avoid gas nonce conflicts).
    *   **Retry Policy:** Linear retry (10 retries, delay 30000ms to allow block resolution).

---

## 2. Core Business Workflows

### Lead Ingestion & Round-Robin Routing
```text
Lead Ingested (Webhook/API)
  --> Validate payload (Email/Phone format)
  --> Queue job: crm:route-lead
  --> Worker runs Round-Robin Algorithm:
        1. Fetch active agents in Project & Branch.
        2. Identify agent with oldest last-assignment timestamp.
        3. Write assignment record to `leads` table.
        4. Trigger job: notifications:send (Agent Alert).
```

### Unit Reservation Expiry Lifecycle
When a user reserves a unit (valid for 48 hours):
1.  API reserves the unit: updates unit status to `RESERVED` and sets a reservation entry.
2.  API pushes a delayed job to the `inventory-expiry` queue:
    *   `delay`: 172,800,000 milliseconds (48 hours).
    *   `jobPayload`: `{ "reservationId": "uuid-1234", "unitId": "uuid-5678" }`.
3.  *Scenario A (Booking completed):* User signs contract within 48 hours. The system cancels the delayed job via its Job ID.
4.  *Scenario B (Reservation expired):* The job fires. Worker checks if booking has been confirmed. If not, it executes a transaction:
    *   Reverts Unit status to `AVAILABLE`.
    *   Writes record to `inventory_history` (Expiry auto-release).
    *   Publishes event `inventory.unit.released` (alerts sales team).

### Blockchain Agreement Registry Workflow
When a customer booking agreement is signed, we ensure the document's validity and hash are recorded on-chain:
```text
Booking Agreement Signed by Client
  --> Legal module saves document in S3
  --> System calculates SHA-256 hash of the PDF
  --> Publish job: blockchain-sync:register-hash
  --> Blockchain Worker:
        1. Connects to Polygon RPC using signer key.
        2. Submits txn to smart contract Registry: registerDocument(bookingId, sha256Hash).
        3. Awaits tx.wait(3 confirmations).
        4. Writes TX Hash and Block Number back to `agreements` PostgreSQL table.
```
*If transaction fails due to network congestion, the queue retry policy automatically handles gas re-pricing and re-submits.*
