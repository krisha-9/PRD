import { NestFactory } from '@nestjs/core';
import { ValidationPipe, VersioningType } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import { WinstonModule } from 'nest-winston';
import * as winston from 'winston';
import helmet from 'helmet';
import compression from 'compression';
import { HttpExceptionFilter } from './core/common/filters/http-exception.filter';
import { AppModule } from './app.module';

async function bootstrap() {
  // Configure winston logger instance for application bootstrap
  const loggerInstance = winston.createLogger({
    level: process.env.NODE_ENV === 'production' ? 'info' : 'debug',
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

  const app = await NestFactory.create(AppModule, {
    logger: WinstonModule.createLogger({ instance: loggerInstance }),
  });

  const configService = app.get(ConfigService);

  // 1. Security Middlewares & Headers
  app.use(helmet());

  const corsOrigins = configService.get<string[]>('app.cors.origins', ['*']);
  const corsMethods = configService.get<string[]>('app.cors.methods', [
    'GET',
    'HEAD',
    'PUT',
    'PATCH',
    'POST',
    'DELETE',
    'OPTIONS',
  ]);
  const corsCredentials = configService.get<boolean>('app.cors.credentials', true);

  app.enableCors({
    origin: corsOrigins,
    methods: corsMethods.join(','),
    credentials: corsCredentials,
  });

  // 2. Performance Middlewares
  app.use(compression());

  // 3. Global Request Validation
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  app.useGlobalFilters(new HttpExceptionFilter());

  // 4. API Prefixing and Versioning (e.g. /api/v1/...)
  const apiPrefix = configService.get<string>('app.apiPrefix', 'api');
  const apiVersion = configService.get<string>('app.apiVersion', '1');

  app.setGlobalPrefix(apiPrefix);
  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: apiVersion,
  });

  // 5. Enable Graceful Shutdown hooks for database connections cleanup
  app.enableShutdownHooks();

  // 6. Swagger API Documentation Setup
  const swaggerTitle = configService.get<string>('swagger.title', 'Real Estate API');
  const swaggerDesc = configService.get<string>('swagger.description', 'API Specification');
  const swaggerVer = configService.get<string>('swagger.version', '1.0.0');

  const swaggerConfig = new DocumentBuilder()
    .setTitle(swaggerTitle)
    .setDescription(swaggerDesc)
    .setVersion(swaggerVer)
    .addBearerAuth()
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('docs/api', app, document);

  const port = configService.get<number>('app.port', 3000);
  await app.listen(port);

  loggerInstance.info(`🚀 Application is running on: http://localhost:${port}/${apiPrefix}/v${apiVersion}`);
  loggerInstance.info(`📚 Swagger docs available at: http://localhost:${port}/docs/api`);
}

bootstrap();
