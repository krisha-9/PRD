# Unified Real Estate Monolith - Enterprise Backend Architecture Specification

This document defines the audited directory structure, transition states, and the definitive modular monolith architecture for the Unified Real Estate Ecosystem.

---

## 1. Repository Layout Audit & Review

### A. Incorrect Folders (Identified & Corrected)
- **`core/` (Root Level) ➔ `src/core/` `[MOVE]`**: Having the NestJS application directories directly at the root was incorrect. It has been moved into the standard source container `src/`.
- **`core/main.ts` & `core/app.module.ts` ➔ `src/main.ts` & `src/app.module.ts` `[MOVE]`**: Main entry files were nested inside `core/`. They have been relocated to the standard NestJS boot location under `src/`.
- **`context/` Subdirectories ➔ `context/` root files `[DELETE/ADD]`**: Subfolders like `context/decisions/` and `context/architecture/` were incorrect and replaced by five explicit markdown logs under the parent `context/` folder.
- **`src/core/database/` ➔ `src/core/database-connections/` `[RENAME]`**: Renamed to avoid name collision with the root-level `/database` directory.

### B. Redundant Folders (Identified & Deleted)
- **`apps/`, `deployments/`, `backups/`, `monitoring/`, `scripts/`, `tools/` (Root) `[DELETE]`**: Redundant frontend, mobile client folders, and duplicate infrastructure locations.
- **`core/crm/email`, `sms`, `whatsapp`, `push` `[DELETE]`**: Redundant communication routes. Delivery services are consolidated under `core/notifications/`.
- **`core/finance/cash-amounts`, `white-amounts` `[DELETE]`**: Cash/White divisions are fields on the Transaction entity, not distinct folders.
- **`core/inventory/availability`, `inventory-status` `[DELETE]`**: Availability and status states are properties of the Unit entity, not separate modules.
- **`core/jobs/schedulers` `[DELETE]`**: Schedulers are redundant since NestJS native scheduling handles cron triggers.
- **`core/reports` & `core/finance/reports` `[DELETE/ADD]`**: Replaced by a single global `src/core/reports/` domain module.
- **`core/booking/booking-history`, `booking-payments` `[DELETE]`**: History belongs to audit logs, and payments are posted to finance.
- **`src/core/dashboard` `[DELETE]`**: Deleted since business dashboards are a frontend UI concern; analytics/reporting APIs are hosted under `reports/`.

### C. Missing Folders (Identified & Added)
- **`src/` `[ADD]`**: Source container for all active application code.
- **`src/core/database-connections/` (with `postgres/`, `mongo/`, `redis/`, `elasticsearch/`) `[ADD]`**: Consolidates database connection adapters.
- **`database/schemas/` `[ADD]`**: For raw schema validations and definitions.
- **`infrastructure/aws/` `[ADD]`**: Houses AWS IAM policies, task definitions, and ECS configs.
- **Root Configurations `[ADD]`**: standard dev configuration files (`package.json`, `nest-cli.json`, `tsconfig.json`, `tsconfig.build.json`, `docker-compose.yml`).
- **Root Environment Files `[ADD]`**: `.env`, `.env.development`, `.env.staging`, `.env.production`.
- **Domain Substructures (e.g. `src/core/auth/`) `[ADD]`**: Initialized with standard subfolders (`controllers`, `services`, `dto`, `entities`, `guards`, `strategies`, `interfaces`, `auth.module.ts`).

---

## 2. Final Recommended Monolith Directory Tree

The following schema maps the complete directory organization. Path statuses are marked with:
- **`[KEEP]`**: Retained correct directory.
- **`[ADD]`**: Newly created directory.
- **`[MOVE]`**: Directory relocated.
- **`[DELETE]`**: Directory removed.

```text
D:\RealEstatePlatform/
│
├── src/                                         # [ADD] Source Container
│   ├── main.ts                                  # [MOVE] Server Bootstrap
│   ├── app.module.ts                            # [MOVE] Main Module Definition
│   │
│   └── core/                                    # [MOVE] Core Module Folder
│       ├── common/                              # [KEEP] Cross-Cutting Concerns
│       │   ├── constants/                       # [KEEP]
│       │   ├── decorators/                      # [KEEP]
│       │   ├── enums/                           # [KEEP]
│       │   ├── exceptions/                      # [KEEP]
│       │   ├── filters/                         # [KEEP]
│       │   ├── guards/                          # [KEEP]
│       │   ├── interceptors/                    # [KEEP]
│       │   ├── middleware/                      # [KEEP]
│       │   ├── pipes/                           # [KEEP]
│       │   ├── serializers/                     # [KEEP]
│       │   ├── types/                           # [KEEP]
│       │   ├── utils/                           # [KEEP]
│       │   └── validators/                      # [KEEP]
│       │
│       ├── config/                              # [KEEP] Config Managers
│       │   ├── app.config.ts                    # [KEEP] App definitions
│       │   ├── database.config.ts               # [KEEP] DB properties
│       │   ├── redis.config.ts                  # [KEEP] Redis properties
│       │   ├── jwt.config.ts                    # [ADD] Token thresholds
│       │   ├── aws.config.ts                    # [KEEP] S3 properties
│       │   ├── elasticsearch.config.ts          # [ADD] ES properties
│       │   ├── openai.config.ts                 # [ADD] OpenAI keys
│       │   ├── claude.config.ts                 # [ADD] Claude keys
│       │   └── environment.validation.ts        # [ADD] Env check schema
│       │
│       ├── auth/                                # [KEEP] Authentication Module
│       │   ├── controllers/                     # [ADD] Auth controllers
│       │   ├── services/                        # [ADD] Auth services
│       │   ├── dto/                             # [ADD] Data Transfer Objects
│       │   ├── entities/                        # [ADD] User sessions schemas
│       │   ├── guards/                          # [ADD] RBAC security guards
│       │   ├── strategies/                      # [ADD] Passport JWT strategies
│       │   ├── interfaces/                      # [ADD] Types declarations
│       │   └── auth.module.ts                   # [ADD] Module setup
│       │
│       ├── users/                               # [KEEP] Users Module
│       ├── roles/                               # [KEEP] Roles Module
│       ├── permissions/                         # [KEEP] Permissions Module
│       ├── branches/                            # [KEEP] Branches Module
│       │
│       ├── database-connections/                # [ADD] DB Connection Layer (Renamed)
│       │   ├── postgres/                        # [ADD] PostgreSQL Connectors
│       │   ├── mongo/                           # [ADD] MongoDB Connectors
│       │   ├── redis/                           # [ADD] Redis Client Pool
│       │   └── elasticsearch/                   # [ADD] ES Indexer Client
│       │
│       ├── crm/                                 # [KEEP] Lead Management Context
│       │   ├── leads/                           # [KEEP] Lead Pipelines
│       │   ├── lead-notes/                      # [KEEP] Leads logs
│       │   ├── lead-activities/                 # [KEEP] Activities log
│       │   ├── lead-assignment/                 # [KEEP] Router engines
│       │   ├── followups/                       # [KEEP] Reminders
│       │   └── site-visits/                     # [KEEP] Visits log
│       │
│       ├── inventory/                           # [KEEP] Property Inventory Context
│       │   ├── projects/                        # [KEEP]
│       │   ├── towers/                          # [KEEP]
│       │   ├── floors/                          # [KEEP]
│       │   ├── units/                           # [KEEP]
│       │   └── pricing/                         # [KEEP] Floor rise/PLC Engine
│       │
│       ├── booking/                             # [KEEP] Bookings Context
│       │   ├── bookings/                        # [KEEP] Booking lifecycle
│       │   ├── reservations/                    # [KEEP] Down payments locks
│       │   ├── allotments/                      # [KEEP] Allocation letters
│       │   ├── agreements/                      # [KEEP] E-Sign contracts
│       │   └── customers/                       # [KEEP] Buyers Profile
│       │
│       ├── finance/                             # [KEEP] Financial Ledger Context
│       │   ├── transactions/                    # [KEEP] Credit/Debit & cash/white ledger
│       │   ├── conversion-rules/                # [KEEP] Cash validation log
│       │   ├── payments/                        # [KEEP] Receivables
│       │   ├── installments/                    # [KEEP] Milestones
│       │   ├── ledgers/                         # [KEEP] Dual entry accounting
│       │   ├── invoices/                        # [KEEP] GST tax invoices
│       │   └── collections/                     # [KEEP] Realizations
│       │
│       ├── audit/                               # [KEEP] System logs
│       │
│       ├── notifications/                       # [KEEP] Delivery Gateways
│       │   ├── whatsapp/                        # [KEEP]
│       │   ├── sms/                             # [KEEP]
│       │   ├── email/                           # [KEEP]
│       │   └── push/                            # [KEEP]
│       │
│       ├── ai/                                  # [KEEP] Artificial Intelligence Context
│       │   ├── providers/                       # [KEEP] Providers Engine
│       │   │   ├── openai/                      # [ADD]
│       │   │   ├── claude/                      # [ADD]
│       │   │   └── textract/                    # [ADD]
│       │   ├── crm/                             # [ADD] Lead AI workflows
│       │   │   ├── lead-scoring/                # [MOVE]
│       │   │   ├── lead-qualification/          # [MOVE]
│       │   │   ├── call-summary/                # [MOVE]
│       │   │   ├── followup-recommendation/     # [MOVE]
│       │   │   └── conversion-prediction/       # [MOVE]
│       │   ├── prompts/                         # [KEEP] Prompts templates
│       │   ├── workflows/                       # [KEEP] LangGraph agents
│       │   ├── evaluations/                     # [KEEP] Accuracy tests
│       │   └── services/                        # [KEEP] OCR & predictions
│       │
│       ├── reports/                             # [ADD] Global Reports Module
│       │   └── reports.module.ts                # [ADD] Module setup
│       ├── search/                              # [KEEP] ES Proxy router
│       ├── files/                               # [KEEP] S3 uploads router
│       │
│       └── jobs/                                # [KEEP] Queue Workers Container
│           ├── cron/                            # [KEEP] Native schedules
│           ├── queues/                          # [KEEP] BullMQ registers
│           └── workers/                         # [KEEP] Processors
│
├── database/                                    # [KEEP] Data migrations/schemas
│   ├── entities/                                # [KEEP] ORM mapping models
│   ├── migrations/                              # [KEEP] SQL history
│   ├── repositories/                            # [KEEP] DB operations
│   ├── seeds/                                   # [KEEP] Default seed data
│   ├── functions/                               # [KEEP] SQL routines
│   ├── procedures/                              # [KEEP] SQL transactional updates
│   ├── views/                                   # [KEEP] Optimized reads
│   └── schemas/                                 # [ADD] Raw validation files
│
├── docs/                                        # [KEEP] Developer logs
│   ├── prd/                                     # [KEEP]
│   ├── architecture/                            # [KEEP]
│   ├── api/                                     # [KEEP]
│   ├── database/                                # [KEEP]
│   ├── deployment/                              # [KEEP]
│   ├── security/                                # [KEEP]
│   └── workflows/                               # [KEEP]
│
├── context/                                     # [KEEP] Decisions & Rules Directory
│   ├── PROJECT_CONTEXT.md                       # [ADD] Project scope & parameters
│   ├── ARCHITECTURE_DECISIONS.md                # [ADD] Technology decisions
│   ├── BUSINESS_RULES.md                        # [ADD] Core calculations rules
│   ├── IMPLEMENTATION_LOG.md                    # [ADD] Development changelogs
│   └── API_PROGRESS.md                          # [ADD] Endpoint state trackers
│
├── tests/                                       # [KEEP] Testing directory
│   ├── unit/                                    # [KEEP]
│   ├── integration/                             # [KEEP]
│   ├── e2e/                                     # [KEEP]
│   └── performance/                             # [KEEP]
│
├── env/                                         # [KEEP] Dev configurations
│
├── .env                                         # [ADD] Environment config template
├── .env.development                             # [ADD] Local settings
├── .env.staging                                 # [ADD] QA settings
├── .env.production                              # [ADD] Production configs
├── package.json                                 # [ADD] Script references
├── nest-cli.json                                # [ADD] Build maps
├── tsconfig.json                                # [ADD] Target configs
├── tsconfig.build.json                          # [ADD] Compile exclusions
├── docker-compose.yml                           # [ADD] Local databases container configuration
└── README.md                                    # [KEEP] Readme documentation
```

---

## 3. Modular Monolith Architecture Diagrams

### A. Module Dependency Diagram (Strict DDD Boundaries)
Displays core layer references. No cross-module imports violating DDD are allowed (monitored via EsLint rules).

```mermaid
graph TD
    classDef coreModule fill:#2e6f40,stroke:#fff,stroke-width:2px,color:#fff;
    classDef supportModule fill:#2a4a75,stroke:#fff,stroke-width:2px,color:#fff;
    classDef genericModule fill:#7a4f15,stroke:#fff,stroke-width:2px,color:#fff;

    Auth[auth/users/roles/permissions/branches]:::genericModule
    Audit[audit]:::genericModule
    Files[files]:::genericModule
    Notifications[notifications]:::genericModule
    Search[search]:::genericModule
    Database[database-connectionspostgres/mongo/redis/es]:::genericModule
    
    Crm[crm]:::coreModule
    Inventory[inventory]:::coreModule
    Booking[booking]:::coreModule
    Finance[finance]:::supportModule
    Ai[ai]:::supportModule
    Jobs[jobs]:::genericModule
    Reports[reports]:::supportModule
    
    %% Dependencies
    Crm --> Auth
    Crm --> Notifications
    Crm --> Ai
    Crm --> Database
    
    Inventory --> Auth
    Inventory --> Database
    
    Booking --> Auth
    Booking --> Inventory
    Booking --> Files
    Booking --> Notifications
    Booking --> Database
    
    Finance --> Auth
    Finance --> Booking
    Finance --> Audit
    Finance --> Database
    
    Ai --> Files
    Ai --> Audit
    Ai --> Database
    
    Reports --> Database
    Reports --> Finance
    Reports --> Booking
    Reports --> Crm
    
    Jobs --> Notifications
    Jobs --> Booking
    Jobs --> Database
    
    class Auth,Audit,Files,Notifications,Search,Jobs,Database genericModule;
    class Crm,Inventory,Booking coreModule;
    class Finance,Ai,Reports supportModule;
```

### B. High-Level Monolithic Architecture Diagram
This diagram displays the unified runtime components and their connections to databases and cloud providers:

```mermaid
graph LR
    subgraph Client Application Interfaces
        Client[REST API Clients]
    end

    subgraph NestJS Modular Monolith Runtime (src/)
        API[Monolith Gateway / Routing]
        AuthMod[Auth & IAM Engine]
        CrmMod[CRM Pipeline Engine]
        InvMod[Inventory & Pricing Engine]
        BkgMod[Booking Orchestrator]
        FinMod[Double-Entry Finance Engine]
        AiMod[AI & Textract Pipeline]
        JobMod[Background Queue / BullMQ]
        RepMod[Global Reports Module]
        DbMod[Database Conn Layer postgres/mongo/redis/es]
        
        API --> AuthMod
        API --> CrmMod
        API --> InvMod
        API --> BkgMod
        API --> FinMod
        API --> AiMod
        API --> RepMod
        
        AuthMod & CrmMod & InvMod & BkgMod & FinMod & AiMod & JobMod & RepMod --> DbMod
    end

    subgraph Core Databases
        Postgres[(PostgreSQL Multi-Tenant)]
        Mongo[(MongoDB Audit DB)]
        Redis[(Redis Cluster)]
        ES[(Elasticsearch Cluster)]
        
        DbMod --> Postgres
        DbMod --> Mongo
        DbMod --> Redis
        DbMod --> ES
    end

    subgraph AWS Cloud Ecosystem & Services
        S3[AWS S3 Private Storage]
        Textract[AWS Textract Service]
        SES[AWS SES / Email Gateway]
        
        FinMod -- Store Invoices --> S3
        AiMod -- Extract OCR --> Textract
        JobMod -- Dispatches alerts --> SES
    end
```
