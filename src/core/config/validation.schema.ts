import * as Joi from 'joi';

export const validationSchema = Joi.object({
  // APP CONFIG
  NODE_ENV: Joi.string()
    .valid('development', 'production', 'test', 'staging')
    .default('development'),
  APP_NAME: Joi.string().required(),
  APP_HOST: Joi.string().default('0.0.0.0'),
  APP_PORT: Joi.number().port().default(3000),
  APP_API_PREFIX: Joi.string().default('api'),
  APP_API_VERSION: Joi.string().default('1'),
  CORS_ORIGINS: Joi.string().default('*'),
  CORS_METHODS: Joi.string().default('GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS'),
  CORS_CREDENTIALS: Joi.boolean().default(true),
  SWAGGER_ENABLED: Joi.boolean().default(true),
  LOG_LEVEL: Joi.string()
    .valid('error', 'warn', 'info', 'http', 'verbose', 'debug', 'silly')
    .default('info'),

  // JWT CONFIG
  JWT_SECRET: Joi.string().min(32).required(),
  JWT_EXPIRES_IN: Joi.string().default('3600s'),
  JWT_REFRESH_SECRET: Joi.string().min(32).required(),
  JWT_REFRESH_EXPIRES_IN: Joi.string().default('7d'),

  // DATABASE CONFIG - PostgreSQL
  POSTGRES_HOST: Joi.string().required(),
  POSTGRES_PORT: Joi.number().port().default(5432),
  POSTGRES_USER: Joi.string().required(),
  POSTGRES_PASSWORD: Joi.string().required(),
  POSTGRES_DB: Joi.string().required(),
  POSTGRES_SSL: Joi.boolean().default(false),
  POSTGRES_SYNCHRONIZE: Joi.boolean().default(false),
  POSTGRES_LOGGING: Joi.boolean().default(false),
  POSTGRES_POOL_SIZE: Joi.number().integer().min(1).default(20),
  POSTGRES_CONNECTION_TIMEOUT: Joi.number().integer().min(0).default(30000),
  POSTGRES_IDLE_TIMEOUT: Joi.number().integer().min(0).default(10000),
  POSTGRES_MIGRATIONS_RUN: Joi.boolean().default(true),

  // DATABASE CONFIG - MongoDB
  MONGO_URI: Joi.string().uri().required(),
  MONGO_DB_NAME: Joi.string().required(),
  MONGO_AUTO_INDEX: Joi.boolean().default(false),
  MONGO_RETRY_WRITES: Joi.boolean().default(true),

  // REDIS CONFIG
  REDIS_HOST: Joi.string().required(),
  REDIS_PORT: Joi.number().port().default(6379),
  REDIS_PASSWORD: Joi.string().allow('').optional(),
  REDIS_TTL: Joi.number().integer().min(0).default(3600),
  REDIS_KEY_PREFIX: Joi.string().default('real_estate:'),
  REDIS_QUEUE_PREFIX: Joi.string().default('real_estate_queue:'),
  REDIS_QUEUE_MAX_RETRIES: Joi.number().integer().min(0).default(3),
  REDIS_QUEUE_RETRY_DELAY: Joi.number().integer().min(0).default(5000),

  // ELASTICSEARCH CONFIG
  ELASTICSEARCH_NODE: Joi.string().uri().required(),
  ELASTICSEARCH_USERNAME: Joi.string().allow('').optional(),
  ELASTICSEARCH_PASSWORD: Joi.string().allow('').optional(),
  ELASTICSEARCH_TIMEOUT: Joi.number().integer().min(0).default(30000),
  ELASTICSEARCH_INDEX_PROPERTIES: Joi.string().default('properties'),
  ELASTICSEARCH_INDEX_LEADS: Joi.string().default('leads'),
  ELASTICSEARCH_INDEX_CUSTOMERS: Joi.string().default('customers'),
  ELASTICSEARCH_INDEX_AUDIT: Joi.string().default('audits'),

  // AWS CONFIG
  AWS_REGION: Joi.string().required(),
  AWS_ACCESS_KEY_ID: Joi.string().required(),
  AWS_SECRET_ACCESS_KEY: Joi.string().required(),
  AWS_S3_BUCKET: Joi.string().required(),
  AWS_CLOUDFRONT_URL: Joi.string().uri().allow('').optional(),
  AWS_TEXTRACT_REGION: Joi.string().required(),
  AWS_S3_DOCUMENTS_BUCKET: Joi.string().required(),
  AWS_S3_AGREEMENTS_BUCKET: Joi.string().required(),
  AWS_S3_CUSTOMER_FILES_BUCKET: Joi.string().required(),
  AWS_S3_CONSTRUCTION_FILES_BUCKET: Joi.string().required(),

  // AI CONFIG
  OPENAI_API_KEY: Joi.string().required(),
  OPENAI_MODEL: Joi.string().default('gpt-4-turbo'),
  OPENAI_TEMPERATURE: Joi.number().min(0).max(2).default(0.2),
  CLAUDE_API_KEY: Joi.string().required(),
  CLAUDE_MODEL: Joi.string().default('claude-3-opus-20240229'),
  LANGGRAPH_ENABLED: Joi.boolean().default(false),
  LANGGRAPH_API_URL: Joi.string().uri().allow('').optional(),
  AI_DEFAULT_PROVIDER: Joi.string().valid('openai', 'claude').default('openai'),
  AI_FALLBACK_PROVIDER: Joi.string().valid('openai', 'claude').default('claude'),

  // FINANCE CONFIG
  FINANCE_ENCRYPTION_KEY: Joi.string().length(64).default('000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'),
  FINANCE_APPROVAL_THRESHOLD: Joi.number().default(5000000),

  // SWAGGER CONFIG
  SWAGGER_TITLE: Joi.string().default('Real Estate Monolith API'),
  SWAGGER_DESCRIPTION: Joi.string().default('Enterprise Real Estate CRM & ERP Platform API Specification (Phase 1)'),
  SWAGGER_VERSION: Joi.string().default('1.0.0'),
  SWAGGER_BEARER_AUTH: Joi.boolean().default(true),
  SWAGGER_TAGS: Joi.string().allow('').optional(),
});
