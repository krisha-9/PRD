# Caching & Search Indexing Strategy

This document details the configuration, namespaces, and invalidation rules for caching (Redis) and search (Elasticsearch).

---

## 1. Redis Caching Strategy

To support 100K+ concurrent requests, we deploy **Redis** as a distributed cache. Caching must account for **multi-tenancy** boundaries to prevent cache-poisoning data leaks.

### Cache Key Namespacing Schema
All cache keys must follow this naming pattern:
```text
re_platform:{tenant_id}:{module}:{entity_name}:{entity_id_or_query_hash}
```
*Example:* `re_platform:00000000-0000-0000-0000-000000000000:inventory:unit:103`

### Cache Configurations & Policies

| Data Type | Cache Key Module | TTL | Invalidation Strategy |
| :--- | :--- | :--- | :--- |
| **User Roles/Permissions** | `auth` | 1 hour | Programmatic invalidation on role updates. |
| **Unit Availability** | `inventory` | 10 mins | Dynamic invalidation on `unit.status` events. |
| **System Settings** | `settings` | 24 hours | Invalidated on settings PUT/PATCH. |
| **Dashboard Metrics** | `reports` | 5 mins | Time-to-live expiry (no manual invalidation). |
| **Financial Ledger** | - | *DO NOT CACHE*| Read directly from DB replicas (no caching allowed). |

### Invalidation Pattern (NestJS Decorator example)
```typescript
@Injectable()
export class UnitsService {
  constructor(private readonly cacheManager: Cache) {}

  @CacheInvalidate((req) => `inventory:unit:${req.params.id}`)
  async updateStatus(unitId: string, status: UnitStatus) {
    // Database write
  }
}
```

---

## 2. Elasticsearch Indexing Strategy

We use **Elasticsearch** for fuzzy search, autocomplete, and aggregated audit dashboard lookups.

### Search Sync Mechanism
We use a **Write-Behind Event-Driven Sync** model via BullMQ to prevent slow DB transactions:
```text
PostgreSQL Write
  --> Database Transaction Commits
  --> Emit Event (e.g., lead.updated)
  --> Queue Job: search-index-sync
  --> Worker updates Elasticsearch index
```

### Core Indices Configurations

#### 1. `leads-index`
Used by sales reps for rapid searching through 1M+ leads.
*   **Settings (Analyzers):** Custom `autocomplete_analyzer` using an `edge_ngram` token filter (min: 2, max: 10 characters).
*   **Index Mapping Example:**
    ```json
    {
      "mappings": {
        "properties": {
          "tenant_id": { "type": "keyword" },
          "first_name": { "type": "text", "analyzer": "autocomplete_analyzer" },
          "last_name": { "type": "text", "analyzer": "autocomplete_analyzer" },
          "email": { "type": "keyword" },
          "phone": { "type": "keyword" },
          "budget": { "type": "integer" },
          "owner_id": { "type": "keyword" }
        }
      }
    }
    ```

#### 2. `units-index`
Powers customer and agent inventory availability checks.
*   **Properties:**
    *   `tenant_id`: Keyword
    *   `project_id`: Keyword
    *   `unit_number`: Text
    *   `base_price`: Float
    *   `status`: Keyword
    *   `configuration`: Keyword (e.g., "3BHK", "2.5BHK")
