# Unified Real Estate Ecosystem (Backend Only)

An enterprise-grade **Modular Monolith** backend architecture designed with NestJS, Clean Architecture, and Domain-Driven Design (DDD) principles.

---

## 📋 Architectural Overview

The system centralizes Real Estate CRM and ERP platforms, providing multi-tenant and multi-branch partitioning. It manages leads pipelines, property inventory, booking workflows, double-entry financial ledgers, audit logging, and LLM-powered automation agents.

### Technology Stack
- **Framework:** NestJS (TypeScript)
- **Database Connection Layer:** Postgres, Mongo, Redis, and Elasticsearch connection adapters grouped under `src/core/database/`.
- **Databases:** PostgreSQL (Relational transactional layer), MongoDB (Audits & logs), Redis (Job queues, rate-limiter, and session caches)
- **Search Engine:** Elasticsearch (Inventory/Leads query synchronization)
- **AI Integrations:** LangGraph (conversational agents), AWS Textract (document OCR checks), Claude & OpenAI APIs
- **Infrastructure:** AWS (ECS, Fargate, RDS, DocumentDB, S3) mapped using Terraform

---

## 📂 Root Repository Structure

The project root consists strictly of the following folders:

- **`src/`**: Source container for NestJS code. Contains `main.ts`, `app.module.ts`, and `core/` domains.
- **`database/`**: Persistent relational definitions including migration steps, procedures, functions, entities, schemas, and seed files.
- **`infrastructure/`**: IaC Terraform definitions, Docker configs, K8s manifests, and monitoring dashboards.
- **`docs/`**: Product Requirements (PRD), API REST tables, workflows, and database security guides.
- **`context/`**: Architectural Decision Records (ADRs) and business rules logs.
- **`tests/`**: Unit tests, integration setups, end-to-end (e2e) tests, and performance load scripts.
- **`env/`**: Partitioned environment configurations.

For a detailed folder-by-folder breakdown, repository audit, missing database entities, API mapping paths, and architectural diagrams, please see the [ARCHITECTURE.md](file:///d:/RealEstatePlatform/ARCHITECTURE.md) file.

For detailed domain business rules and multi-tenant partitioning strategies, please see the [PROJECT_CONTEXT.md](file:///d:/RealEstatePlatform/context/PROJECT_CONTEXT.md) file under `context/`.

---

## 🛠️ Development & Deployment Rules

1. **Monolith Boundary:** Microservice deployments or external event buses are out-of-scope. All modules reside inside `src/core/` and run as a single process.
2. **Backend-Only Boundary:** Do not add React, Next.js, or mobile codebases. Frontend views are built and managed in a separate consumer application layer.
3. **Database Integrity:** No direct database connections across modules are permitted. If `booking/` needs `inventory/` pricing data, it must invoke the public `InventoryService` interface. All databases are accessed through the `src/core/database/` connection abstraction layer.
4. **Tenant Isolation:** All database actions must validate the `x-tenant-id` header to enforce PostgreSQL schema separation and Redis prefixes.
5. **Double-Entry Verification:** Posting transactions in `finance/` requires re-authentication headers (`x-verification-password`).
