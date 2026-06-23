import { registerAs } from '@nestjs/config';

export interface AppConfig {
  name: string;
  env: string;
  host: string;
  port: number;
  apiPrefix: string;
  apiVersion: string;
  cors: {
    origins: string[];
    methods: string[];
    credentials: boolean;
  };
  swagger: {
    enabled: boolean;
  };
  logLevel: string;
}

export default registerAs('app', (): AppConfig => {
  const defaultOrigins = ['*'];
  const defaultMethods = ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'];

  const origins = process.env.CORS_ORIGINS
    ? process.env.CORS_ORIGINS.split(',').map((o) => o.trim())
    : defaultOrigins;

  const methods = process.env.CORS_METHODS
    ? process.env.CORS_METHODS.split(',').map((m) => m.trim())
    : defaultMethods;

  return {
    name: process.env.APP_NAME!,
    env: process.env.NODE_ENV!,
    host: process.env.APP_HOST!,
    port: parseInt(process.env.APP_PORT!, 10),
    apiPrefix: process.env.APP_API_PREFIX!,
    apiVersion: process.env.APP_API_VERSION!,
    cors: {
      origins,
      methods,
      credentials: process.env.CORS_CREDENTIALS === 'true',
    },
    swagger: {
      enabled: process.env.SWAGGER_ENABLED === 'true',
    },
    logLevel: process.env.LOG_LEVEL!,
  };
});
