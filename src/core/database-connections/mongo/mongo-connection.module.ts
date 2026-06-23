import { Module, OnApplicationShutdown } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { DatabaseConfig } from '@config/database.config';
import { MongoHealthIndicator } from './mongo-health.indicator';
import * as winston from 'winston';

@Module({
  imports: [
    MongooseModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const dbConfig = configService.get<DatabaseConfig>('database')!;
        return {
          uri: dbConfig.mongo.uri,
          dbName: dbConfig.mongo.dbName,
          autoIndex: dbConfig.mongo.autoIndex,
          retryWrites: dbConfig.mongo.retryWrites,
          connectionFactory: (connection) => {
            const logger = winston.createLogger({
              format: winston.format.json(),
              transports: [new winston.transports.Console()],
            });

            connection.on('connected', () => {
              logger.info('🟢 MongoDB successfully connected!');
            });
            connection.on('disconnected', () => {
              logger.warn('🔴 MongoDB disconnected.');
            });
            connection.on('reconnecting', () => {
              logger.warn('🟠 MongoDB reconnecting...');
            });
            connection.on('error', (err: any) => {
              logger.error(`❌ MongoDB connection error/failed: ${err.message}`);
            });

            return connection;
          },
        };
      },
    }),
  ],
  providers: [MongoHealthIndicator],
  exports: [MongoHealthIndicator, MongooseModule],
})
export class MongoConnectionModule implements OnApplicationShutdown {
  private readonly logger = winston.createLogger({
    format: winston.format.json(),
    transports: [new winston.transports.Console()],
  });

  async onApplicationShutdown() {
    this.logger.info('🔌 MongoDB connection shutting down...');
  }
}
