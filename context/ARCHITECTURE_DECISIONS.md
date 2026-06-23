# Unified Real Estate Monolith - ARCHITECTURE_DECISIONS

This document logs the Architectural Decision Records (ADRs) for the Unified Real Estate Monolith backend.

---

## ADR 1: Architecture Style - Modular Monolith
- **Context:** The system needs domain isolation, clean modularity, and scalability, but microservices introduce operational complexity, network latency, and transactional overhead.
- **Decision:** Implement a **Modular Monolith** using NestJS modules. Modules communicate only via services or interfaces. No direct cross-module DB modifications are allowed.
- **Consequences:** Simple deployments (single ECS Fargate container), lower latency, strong transactional safety, with a clear path to microservices if needed in the future.

---

## ADR 2: Multi-Tenancy - PostgreSQL Schemas (One-Schema-Per-Tenant)
- **Context:** The CRM+ERP platform operates as a multi-tenant SaaS for real estate developers. Data isolation is a critical legal and security requirement.
- **Decision:** Partition tenant data using **PostgreSQL Schemas**. A dynamic connection pool interceptor determines the schema search path at runtime based on the `x-tenant-id` header.
- **Consequences:** Complete tables isolation at the database level. Prevents accidental leakage while sharing the same RDS instance for cost efficiency.

---

## ADR 3: MongoDB for Audits & AI Logs
- **Context:** Transaction histories, entity state changes, and AI evaluations generate a large volume of unstructured, append-only logs.
- **Decision:** Utilize **MongoDB** as the secondary database for audit trails and AI logs. Relational transactional schemas remain in PostgreSQL.
- **Consequences:** Relieves PostgreSQL from high-volume logs operations. Fast document insertion rates and flexible schemas for logs/AI payloads.

---

## ADR 4: Caching & Jobs Queue - Redis
- **Context:** Asynchronous tasks (notification templates, contract OCR validations) must execute outside the HTTP request/response thread.
- **Decision:** Use **Redis** as the caching engine and the backend store for **BullMQ** task queues.
- **Consequences:** Provides fast transient storage, rate-limiting counters, and robust queue workers.

---

## ADR 5: Consolidated Database Layer
- **Context:** Hardcoding database connection strings inside domains creates tight coupling and makes multi-tenant schema switches difficult to test.
- **Decision:** Establish a unified connection layer under `core/database/` grouping `postgres`, `mongo`, `redis`, and `elasticsearch` adapters.
- **Consequences:** Decouples connection orchestration from business logic. Centralizes connection pooling, reconnection policies, and tenant routing interceptors.
