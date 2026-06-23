import { Injectable, HttpException, HttpStatus } from '@nestjs/common';
import { HealthCheckService } from '@nestjs/terminus';
import { ConfigService } from '@nestjs/config';
import { PostgresHealthIndicator } from '../database-connections/postgres/postgres-health.indicator';
import { MongoHealthIndicator } from '../database-connections/mongo/mongo-health.indicator';
import { RedisHealthIndicator } from '../database-connections/redis/redis-health.indicator';
import { ElasticsearchHealthIndicator } from '../database-connections/elasticsearch/elasticsearch-health.indicator';

@Injectable()
export class HealthService {
  constructor(
    private readonly health: HealthCheckService,
    private readonly postgresIndicator: PostgresHealthIndicator,
    private readonly mongoIndicator: MongoHealthIndicator,
    private readonly redisIndicator: RedisHealthIndicator,
    private readonly elasticsearchIndicator: ElasticsearchHealthIndicator,
    private readonly configService: ConfigService,
  ) {}

  async checkHealth() {
    try {
      const checkResult = await this.health.check([
        () => this.postgresIndicator.check('postgres'),
        () => this.mongoIndicator.check('mongo'),
        () => this.redisIndicator.check('redis'),
        () => this.elasticsearchIndicator.check('elasticsearch'),
      ]);

      return {
        status: 'ok',
        environment: this.configService.get<string>('app.env', 'development'),
        version: this.configService.get<string>('swagger.version', '1.0.0'),
        uptime: Math.floor(process.uptime()),
        timestamp: new Date().toISOString(),
        services: {
          postgres: checkResult.info?.postgres?.status || 'up',
          mongo: checkResult.info?.mongo?.status || 'up',
          redis: checkResult.info?.redis?.status || 'up',
          elasticsearch: checkResult.info?.elasticsearch?.status || 'up',
        },
      };
    } catch (error: any) {
      const response = error.response || {};
      const services = {
        postgres: response.info?.postgres?.status || response.error?.postgres?.status || 'down',
        mongo: response.info?.mongo?.status || response.error?.mongo?.status || 'down',
        redis: response.info?.redis?.status || response.error?.redis?.status || 'down',
        elasticsearch: response.info?.elasticsearch?.status || response.error?.elasticsearch?.status || 'down',
      };

      const resultBody = {
        status: 'error',
        environment: this.configService.get<string>('app.env', 'development'),
        version: this.configService.get<string>('swagger.version', '1.0.0'),
        uptime: Math.floor(process.uptime()),
        timestamp: new Date().toISOString(),
        services,
      };

      throw new HttpException(resultBody, HttpStatus.SERVICE_UNAVAILABLE);
    }
  }
}
