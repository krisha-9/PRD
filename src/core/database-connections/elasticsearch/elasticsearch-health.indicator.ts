import { Injectable } from '@nestjs/common';
import { HealthIndicator, HealthIndicatorResult, HealthCheckError } from '@nestjs/terminus';
import { ElasticsearchService } from '@nestjs/elasticsearch';
import * as winston from 'winston';

@Injectable()
export class ElasticsearchHealthIndicator extends HealthIndicator {
  private readonly logger = winston.createLogger({
    format: winston.format.json(),
    transports: [new winston.transports.Console()],
  });

  constructor(private readonly elasticsearchService: ElasticsearchService) {
    super();
  }

  async check(key: string): Promise<HealthIndicatorResult> {
    try {
      const pingResponse = await this.elasticsearchService.ping();
      const isHealthy = !!pingResponse;
      const result = this.getStatus(key, isHealthy);
      if (isHealthy) {
        return result;
      }
      throw new HealthCheckError('Elasticsearch health check failed', result);
    } catch (error: any) {
      this.logger.error(`[Elasticsearch Health Check Failed] ${error.message}`);
      const result = this.getStatus(key, false, { message: error.message });
      throw new HealthCheckError('Elasticsearch health check failed', result);
    }
  }
}
