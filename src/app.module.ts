import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { ScheduleModule } from '@nestjs/schedule';

// Configurations
import {
  appConfig,
  databaseConfig,
  redisConfig,
  elasticsearchConfig,
  awsConfig,
  aiConfig,
  swaggerConfig,
  jwtConfig,
  validationSchema,
} from '@config/index';

// Core Modules
import { DatabaseConnectionsModule } from './core/database-connections/database-connections.module';
import { HealthModule } from './core/health/health.module';

@Module({
  imports: [
    // 1. Global Environmental Variables Joi Validation & Configurations
    ConfigModule.forRoot({
      isGlobal: true,
      load: [
        appConfig,
        databaseConfig,
        redisConfig,
        elasticsearchConfig,
        awsConfig,
        aiConfig,
        swaggerConfig,
        jwtConfig,
      ],
      validationSchema,
    }),

    // 2. Global Rate Limiter Configuration
    ThrottlerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => [
        {
          ttl: configService.get<number>('app.throttler.ttl', 60000),
          limit: configService.get<number>('app.throttler.limit', 100),
        },
      ],
    }),

    // 3. Cron & Scheduled Background Jobs Module
    ScheduleModule.forRoot(),

    // 4. Shared Database Connection Layer
    DatabaseConnectionsModule,

    // 5. Health & Observability Module
    HealthModule,
  ],
})
export class AppModule {}
