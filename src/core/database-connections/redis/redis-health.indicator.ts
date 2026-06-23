import { Injectable } from '@nestjs/common';
import { HealthIndicator, HealthIndicatorResult, HealthCheckError } from '@nestjs/terminus';
import { RedisService } from './redis.service';
import * as winston from 'winston';

@Injectable()
export class RedisHealthIndicator extends HealthIndicator {
  private readonly logger = winston.createLogger({
    format: winston.format.json(),
    transports: [new winston.transports.Console()],
  });

  constructor(private readonly redisService: RedisService) {
    super();
  }

  async check(key: string): Promise<HealthIndicatorResult> {
    try {
      const pingResponse = await this.redisService.ping();
      const isHealthy = pingResponse === 'PONG';
      const result = this.getStatus(key, isHealthy);
      if (isHealthy) {
        return result;
      }
      throw new HealthCheckError('Redis health check failed', result);
    } catch (error: any) {
      this.logger.error(`[Redis Health Check Failed] ${error.message}`);
      const result = this.getStatus(key, false, { message: error.message });
      throw new HealthCheckError('Redis health check failed', result);
    }
  }
}
