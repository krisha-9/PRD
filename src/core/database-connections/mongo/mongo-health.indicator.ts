import { Injectable } from '@nestjs/common';
import { HealthIndicator, HealthIndicatorResult, HealthCheckError } from '@nestjs/terminus';
import { InjectConnection } from '@nestjs/mongoose';
import { Connection } from 'mongoose';
import * as winston from 'winston';

@Injectable()
export class MongoHealthIndicator extends HealthIndicator {
  private readonly logger = winston.createLogger({
    format: winston.format.json(),
    transports: [new winston.transports.Console()],
  });

  constructor(
    @InjectConnection()
    private readonly connection: Connection,
  ) {
    super();
  }

  async check(key: string): Promise<HealthIndicatorResult> {
    try {
      const readyState = this.connection.readyState;
      const isHealthy = readyState === 1;
      const result = this.getStatus(key, isHealthy, { readyState });
      if (isHealthy) {
        return result;
      }
      throw new HealthCheckError('MongoDB health check failed', result);
    } catch (error: any) {
      this.logger.error(`[MongoDB Health Check Failed] ${error.message}`);
      const result = this.getStatus(key, false, { message: error.message });
      throw new HealthCheckError('MongoDB health check failed', result);
    }
  }
}
