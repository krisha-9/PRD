# Database Connection Audit & Lifecycle Specification

This document details the configuration, connection lifecycle, and recovery patterns for all infrastructure adapters (PostgreSQL, MongoDB, Redis, and Elasticsearch) within the Modular Monolith platform.

---

## 1. Dependency Diagram

The following Mermaid diagram outlines the connection setup and runtime initialization flow:

```mermaid
graph TD
    A[NestJS bootstrap main.ts] --> B[AppModule Initialization]
    B --> C[ConfigModule validations with Joi]
    C --> D[DatabaseConnectionsModule Loading]
    
    D --> E[PostgresConnectionModule]
    D --> F[MongoConnectionModule]
    D --> G[RedisConnectionModule]
    D --> H[ElasticsearchConnectionModule]

    E --> E1[TypeOrmModule DataSource]
    F --> F1[MongooseModule Connection]
    G --> G1[ioredis Client]
    H --> H1[ElasticsearchService Client]

    E1 --> K[HealthModule checks]
    F1 --> K
    G1 --> K
    H1 --> K
```

---

## 2. Infrastructure Configuration & Verification Metrics

Below is a breakdown of the production values configured, validated on startup, and actively utilized:

| Environment Variable | Configured Value (Prod Default) | Validation Rule | Purpose |
| :--- | :--- | :--- | :--- |
| `POSTGRES_POOL_SIZE` | `20` | `Joi.number().integer().min(1)` | Connection pooling limit |
| `POSTGRES_CONNECTION_TIMEOUT` | `30000` (30s) | `Joi.number().integer().min(0)` | Connection timeout |
| `POSTGRES_IDLE_TIMEOUT` | `10000` (10s) | `Joi.number().integer().min(0)` | Max idle connection lifetime |
| `POSTGRES_SYNCHRONIZE` | `false` | `Joi.boolean().default(false)` | Disable sync to protect schemas |
| `POSTGRES_MIGRATIONS_RUN` | `true` | `Joi.boolean().default(true)` | Run migrations automatically |
| `MONGO_AUTO_INDEX` | `false` | `Joi.boolean().default(false)` | Disable auto-index creation in prod |
| `MONGO_RETRY_WRITES` | `true` | `Joi.boolean().default(true)` | Retry writes on temporary faults |
| `REDIS_QUEUE_MAX_RETRIES` | `3` | `Joi.number().integer().min(0)` | Queue job retry threshold |
| `REDIS_QUEUE_RETRY_DELAY` | `5000` (5s) | `Joi.number().integer().min(0)` | Queue retry delay |
| `ELASTICSEARCH_TIMEOUT` | `30000` (30s) | `Joi.number().integer().min(0)` | ES Request Timeout |

---

## 3. Database Lifecycle & Recovery Patterns

### A. Connection Lifecycle
Connections are established asynchronously during the NestJS `onModuleInit` lifecycle hook, validating connection coordinates before request routers are activated.
- **Postgres**: TypeORM manages connections through a TCP pool (`pg-pool`). Idle connections are automatically pruned to prevent connection leaks.
- **MongoDB**: Mongoose opens connection pools for transactions.
- **Redis**: Persistent TCP connection client (`ioredis`) managed through custom providers.
- **Elasticsearch**: HTTP connection client pool managing keep-alive headers.

### B. Startup Sequence
1. **Config Validation**: Joi validates the env variables. Any missing key throws an exception and halts execution.
2. **NestJS Dependency Graph Init**: Connections load sequentially.
3. **Pings and Verifications**: Modules run ping commands (e.g. Mongoose check, Postgres test query, Redis ping, ES ping) and log success results via Winston.
4. **App Listen**: Controller route activation.

### C. Shutdown Sequence
On receiving `SIGTERM` or `SIGINT`, the application triggers NestJS shutdown hooks:
1. **Controller Route Suspension**: Stop taking new incoming requests.
2. **Adapters Graceful Exit**:
   - **Postgres**: TypeORM terminates the connection pool, waiting for active queries to complete or timeout.
   - **Mongoose**: Calls `.close()` on active connections.
   - **Redis**: Calls `.quit()` to close sockets gracefully.
   - **Elasticsearch**: Closes active client streams.
3. **Process Exit**: Clean exit code 0.

### D. Pooling Strategy
- **PostgreSQL**: Hardened using connection pool limits (`POSTGRES_POOL_SIZE` default 20) with idle limits.
- **MongoDB**: Managed by MongoDB native node driver pool (defaulting to max 100 concurrent pool connections).

### E. Retry Strategy (Exponential Backoff)
- **Redis**: Employs custom exponential backoff calculation:
  ```typescript
  retryStrategy: (times) => Math.min(times * 1000, 15000)
  ```
- **Elasticsearch**: Configured with a default `maxRetries: 3` parameter for transient client connection errors.
- **MongoDB & PostgreSQL**: Relies on underlying driver auto-reconnect configurations with custom logged warnings on connection failure alerts.

### F. Timeout Strategy
Strict network timeouts are enforced globally:
- Database query connection timeouts are bounded (Postgres at 30s, Elasticsearch at 30s) to prevent thread block scenarios.

### G. Failure Recovery Strategy
If any server disconnects mid-lifecycle:
1. Drivers enter reconnect loops.
2. Health Check API (`GET /api/v1/health`) immediately reports status as `down` (503 Service Unavailable).
3. System logs alerts via Winston.
4. Once the database goes back online, connection states resolve to healthy automatically without process restarts.

---

## 4. High-Load Behavior
- **Connection Queuing**: If Postgres or Redis pools are exhausted, requests queue up until connection timeout limits are hit.
- **Backpressure**: Rate-limiting (via Throttler) manages traffic density to prevent connection database server crashes.
