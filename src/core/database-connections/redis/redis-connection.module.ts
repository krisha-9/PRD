import { Module, Inject, OnApplicationShutdown } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { RedisService } from './redis.service';
import { RedisHealthIndicator } from './redis-health.indicator';
import { RedisConfig } from '@config/redis.config';
import { REDIS_CLIENT } from '../constants/database.constants';
import * as winston from 'winston';

@Module({
  imports: [ConfigModule],
  providers: [
    {
      provide: REDIS_CLIENT,
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const redisConfig = configService.get<RedisConfig>('redis')!;
        const logger = winston.createLogger({
          format: winston.format.json(),
          transports: [new winston.transports.Console()],
        });

        const client = new Redis({
          host: redisConfig.host,
          port: redisConfig.port,
          password: redisConfig.password,
          keyPrefix: redisConfig.keyPrefix,
          retryStrategy: (times) => {
            // Exponential backoff reconnect strategy
            const delay = Math.min(times * 1000, 15000);
            logger.warn(`Redis connection retry attempt ${times} starting in ${delay}ms`);
            return delay;
          },
        });

        client.on('connect', () => {
          logger.info('🟢 Redis client connecting...');
        });

        client.on('ready', () => {
          logger.info('🟢 Redis client successfully connected and ready!');
        });

        client.on('close', () => {
          logger.warn('🔴 Redis client connection closed.');
        });

        client.on('reconnecting', () => {
          logger.warn('🟠 Redis client reconnecting...');
        });

        client.on('error', (err: any) => {
          logger.error(`❌ Redis client connection error: ${err.message}`);
        });

        client.on('end', () => {
          logger.error('❌ Redis connection ended. Reconnect threshold exceeded.');
        });

        return client;
      },
    },
    RedisService,
    RedisHealthIndicator,
  ],
  exports: [REDIS_CLIENT, RedisService, RedisHealthIndicator],
})
export class RedisConnectionModule implements OnApplicationShutdown {
  private readonly logger = winston.createLogger({
    format: winston.format.json(),
    transports: [new winston.transports.Console()],
  });

  constructor(
    @Inject(REDIS_CLIENT)
    private readonly redisClient: Redis,
  ) {}

  async onApplicationShutdown() {
    this.logger.info('🔌 Redis connection shutting down...');
    try {
      await this.redisClient.quit();
      this.logger.info('🟢 Redis client gracefully disconnected.');
    } catch (err: any) {
      this.logger.error(`❌ Redis client disconnection failed: ${err.message}`);
    }
  }
}
