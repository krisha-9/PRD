import { registerAs } from '@nestjs/config';

export interface RedisConfig {
  host: string;
  port: number;
  password?: string;
  ttl: number;
  keyPrefix: string;
  queuePrefix: string;
  maxRetries: number;
  retryDelay: number;
}

export default registerAs('redis', (): RedisConfig => ({
  host: process.env.REDIS_HOST!,
  port: parseInt(process.env.REDIS_PORT!, 10),
  password: process.env.REDIS_PASSWORD || undefined,
  ttl: parseInt(process.env.REDIS_TTL!, 10),
  keyPrefix: process.env.REDIS_KEY_PREFIX!,
  queuePrefix: process.env.REDIS_QUEUE_PREFIX!,
  maxRetries: parseInt(process.env.REDIS_QUEUE_MAX_RETRIES!, 10),
  retryDelay: parseInt(process.env.REDIS_QUEUE_RETRY_DELAY!, 10),
}));
