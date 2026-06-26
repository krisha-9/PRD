# CRM Module Security & Integration Review

This document provides a review of security requirements, integration hooks, and future AI touchpoints.

## CRM Module Scope Verification

For Phase 2A, the system implements only the foundation for Lead Management. The boundaries are verified below:

| Feature / Sub-System | Scope for Phase 2A | Future Phase |
|---|---|---|
| **Lead Sources & Lifecycle** | **Yes**: Enums, validations | - |
| **Lead & Note Entities** | **Yes**: Schema, database indexes | - |
| **Lead Repositories & DTOs** | **Yes**: Custom QueryBuilders | - |
| **Lead Service & Controllers** | **Yes**: Basic CRUD, transition logic | - |
| **Lead Notes** | **Yes**: Appending and listing logs | - |
| **Round Robin Engine** | **No** | Phase 2B / 2C |
| **Site Visit Scheduler** | **No** | Phase 2B / 2C |
| **AI Scoring & Prediction** | **No** | Phase 3 |
| **WhatsApp/SMS Automations** | **No** | Phase 3 |

---

## Future AI Integration Touchpoints

The Lead Management foundation is designed with specific extension hooks to support future machine learning and LLM integrations.

### 1. AI Lead Scoring
- **Concept**: Assess lead quality and buy probability.
- **Hook**: The `leads` table includes a `budget` and `remarks` field, and status history logs. AI models can read these details to calculate a numeric score.
- **Action**: A future service will append a score column or score metadata to flag high-value leads.

### 2. Conversational Agents (WhatsApp & SMS)
- **Concept**: LLMs chat with incoming leads to perform initial qualification.
- **Hook**: Notes appended to the lead can be marked with a tag or source (e.g., `SYSTEM_AI_BOT`). The system stores conversation history in `lead_notes` before changing the status to `INTERESTED` or `SITE_VISIT_SCHEDULED`.

### 3. Smart Assignment (AI Matching)
- **Concept**: Matches leads to agents with the highest conversion rate for similar profiles.
- **Hook**: `assignedToUserId` changes will track agent performance history, which the recommendation engine can process.
