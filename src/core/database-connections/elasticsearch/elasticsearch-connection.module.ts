import { Module, OnModuleInit, OnApplicationShutdown } from '@nestjs/common';
import { ElasticsearchModule, ElasticsearchService } from '@nestjs/elasticsearch';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ElasticsearchConfig } from '@config/elasticsearch.config';
import { ElasticsearchHealthIndicator } from './elasticsearch-health.indicator';
import { ELASTICSEARCH_CLIENT } from '../constants/database.constants';
import * as winston from 'winston';

@Module({
  imports: [
    ElasticsearchModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const esConfig = configService.get<ElasticsearchConfig>('elasticsearch')!;

        const auth = esConfig.auth?.username && esConfig.auth?.password
          ? { username: esConfig.auth.username, password: esConfig.auth.password }
          : undefined;

        return {
          node: esConfig.node,
          auth,
          requestTimeout: esConfig.requestTimeout,
          maxRetries: 3,
        };
      },
    }),
  ],
  providers: [
    ElasticsearchHealthIndicator,
    {
      provide: ELASTICSEARCH_CLIENT,
      useExisting: ElasticsearchService,
    },
  ],
  exports: [ElasticsearchHealthIndicator, ElasticsearchModule, ELASTICSEARCH_CLIENT],
})
export class ElasticsearchConnectionModule implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = winston.createLogger({
    format: winston.format.json(),
    transports: [new winston.transports.Console()],
  });

  constructor(private readonly elasticsearchService: ElasticsearchService) {}

  async onModuleInit() {
    try {
      this.logger.info('🟠 Connecting to Elasticsearch...');
      const ping = await this.elasticsearchService.ping();
      if (ping) {
        this.logger.info('🟢 Elasticsearch client successfully connected!');
      } else {
        this.logger.error('❌ Elasticsearch ping failed!');
      }
    } catch (err: any) {
      this.logger.error(`❌ Elasticsearch connection failed: ${err.message}`);
    }
  }

  async onApplicationShutdown() {
    this.logger.info('🔌 Elasticsearch client connection shutting down...');
  }
}
