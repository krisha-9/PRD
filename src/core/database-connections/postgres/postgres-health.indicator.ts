import { Injectable } from '@nestjs/common';
import { HealthIndicator, HealthIndicatorResult, HealthCheckError } from '@nestjs/terminus';
import { DataSource } from 'typeorm';
import { InjectDataSource } from '@nestjs/typeorm';
import * as winston from 'winston';

@Injectable()
export class PostgresHealthIndicator extends HealthIndicator {
  private readonly logger = winston.createLogger({
    format: winston.format.json(),
    transports: [new winston.transports.Console()],
  });

  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
  ) {
    super();
  }

  async check(key: string): Promise<HealthIndicatorResult> {
    try {
      await this.dataSource.query('SELECT 1;');
      return this.getStatus(key, true);
    } catch (error: any) {
      this.logger.error(`[Postgres Health Check Failed] ${error.message}`);
      const result = this.getStatus(key, false, { message: error.message });
      throw new HealthCheckError('Postgres health check failed', result);
    }
  }
}
