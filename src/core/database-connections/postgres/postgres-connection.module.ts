import { Module, OnModuleInit, OnApplicationShutdown } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { DatabaseConfig } from '@config/database.config';
import { TypeOrmWinstonLogger } from './typeorm-logger';
import { PostgresHealthIndicator } from './postgres-health.indicator';
import { DataSource } from 'typeorm';
import * as winston from 'winston';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const dbConfig = configService.get<DatabaseConfig>('database')!;

        const winstonLogger = winston.createLogger({
          level: configService.get<string>('app.logLevel', 'info') === 'debug' ? 'debug' : 'info',
          format: winston.format.combine(
            winston.format.timestamp(),
            winston.format.json(),
          ),
          transports: [
            new winston.transports.Console({
              format: winston.format.combine(
                winston.format.colorize(),
                winston.format.simple(),
              ),
            }),
          ],
        });

        return {
          type: 'postgres',
          host: dbConfig.postgres.host,
          port: dbConfig.postgres.port,
          username: dbConfig.postgres.username,
          password: dbConfig.postgres.password,
          database: dbConfig.postgres.database,
          ssl: dbConfig.postgres.ssl ? { rejectUnauthorized: false } : false,
          synchronize: dbConfig.postgres.synchronize,
          logging: dbConfig.postgres.logging,
          logger: new TypeOrmWinstonLogger(winstonLogger),
          migrationsRun: dbConfig.postgres.migrationsRun,
          extra: {
            max: dbConfig.postgres.poolSize,
            connectionTimeoutMillis: dbConfig.postgres.connectionTimeout,
            idleTimeoutMillis: dbConfig.postgres.idleTimeout,
          },
          autoLoadEntities: true,
          keepConnectionAlive: true,
        };
      },
    }),
  ],
  providers: [PostgresHealthIndicator],
  exports: [PostgresHealthIndicator, TypeOrmModule],
})
export class PostgresConnectionModule implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = winston.createLogger({
    format: winston.format.json(),
    transports: [new winston.transports.Console()],
  });

  constructor(private readonly dataSource: DataSource) {}

  async onModuleInit() {
    try {
      if (this.dataSource.isInitialized) {
        this.logger.info('🟢 PostgreSQL successfully connected and pool initialized!');
      } else {
        this.logger.error('❌ PostgreSQL connection failed to initialize!');
      }
    } catch (err: any) {
      this.logger.error(`❌ PostgreSQL connection init error: ${err.message}`);
    }
  }

  async onApplicationShutdown() {
    this.logger.info('🔌 PostgreSQL connection pool shutting down...');
  }
}
