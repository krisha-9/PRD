# Unified Real Estate Monolith - API_PROGRESS

This document tracks implementation status of the Phase 1 REST APIs.

---

## 1. Authentication & Identity Management

| Method | Route | Description | Status |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/auth/login` | Authenticate user, return JWT tokens | 📝 PLANNED |
| `POST` | `/api/v1/auth/refresh` | Refresh JWT access tokens | 📝 PLANNED |
| `POST` | `/api/v1/auth/forgot-password` | Dispatches reset token | 📝 PLANNED |
| `POST` | `/api/v1/auth/reset-password` | Updates password | 📝 PLANNED |
| `GET` | `/api/v1/users` | List users (paginated, branch filters) | 📝 PLANNED |
| `POST` | `/api/v1/users` | Create user and assign Roles | 📝 PLANNED |

---

## 2. CRM (Lead Management)

| Method | Route | Description | Status |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/crm/leads` | Queries lead list | 📝 PLANNED |
| `POST` | `/api/v1/crm/leads` | Capture new lead from portal | 📝 PLANNED |
| `PATCH` | `/api/v1/crm/leads/:id/status` | Update lifecycle stage | 📝 PLANNED |
| `POST` | `/api/v1/crm/leads/:id/activities` | Log a phone call, meeting | 📝 PLANNED |

---

## 3. Property Inventory Management

| Method | Route | Description | Status |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/inventory/projects` | List projects (ongoing, completed) | 📝 PLANNED |
| `GET` | `/api/v1/inventory/units` | Queries unit availability list | 📝 PLANNED |
| `GET` | `/api/v1/inventory/units/:id/pricing`| customized floor rise/PLC pricing | 📝 PLANNED |

---

## 4. Booking & Payments

| Method | Route | Description | Status |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/bookings` | Executes booking agreements | 📝 PLANNED |
| `POST` | `/api/v1/inventory/units/:id/reserve`| Triggers 48h locks | 📝 PLANNED |

---

## 5. Finance & Transactions

| Method | Route | Description | Status |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/finance/transactions` | Writes dual-entry transaction. Requires auth & administrative verification header. | 📝 PLANNED |
| `GET` | `/api/v1/finance/ledgers` | Get double-entry ledger summaries | 📝 PLANNED |
| `POST` | `/api/v1/finance/conversion-rules` | Configure Cash-to-White logic ratios | 📝 PLANNED |

---

## 6. Search & Files

| Method | Route | Description | Status |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/search` | Query ES cluster for listings | 📝 PLANNED |
| `POST` | `/api/v1/files/upload` | Upload files to private S3 | 📝 PLANNED |
| `POST` | `/api/v1/ai/assistants/chat` | Chat with LangGraph assistant | 📝 PLANNED |
