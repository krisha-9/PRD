import { registerAs } from '@nestjs/config';

export interface DatabaseConfig {
  postgres: {
    host: string;
    port: number;
    username: string;
    password?: string;
    database: string;
    ssl: boolean;
    synchronize: boolean;
    logging: boolean;
    poolSize: number;
    connectionTimeout: number;
    idleTimeout: number;
    migrationsRun: boolean;
  };
  mongo: {
    uri: string;
    dbName: string;
    autoIndex: boolean;
    retryWrites: boolean;
  };
}

export default registerAs('database', (): DatabaseConfig => ({
  postgres: {
    host: process.env.POSTGRES_HOST!,
    port: parseInt(process.env.POSTGRES_PORT!, 10),
    username: process.env.POSTGRES_USER!,
    password: process.env.POSTGRES_PASSWORD,
    database: process.env.POSTGRES_DB!,
    ssl: process.env.POSTGRES_SSL === 'true',
    synchronize: process.env.POSTGRES_SYNCHRONIZE === 'true',
    logging: process.env.POSTGRES_LOGGING === 'true',
    poolSize: parseInt(process.env.POSTGRES_POOL_SIZE!, 10),
    connectionTimeout: parseInt(process.env.POSTGRES_CONNECTION_TIMEOUT!, 10),
    idleTimeout: parseInt(process.env.POSTGRES_IDLE_TIMEOUT!, 10),
    migrationsRun: process.env.POSTGRES_MIGRATIONS_RUN === 'true',
  },
  mongo: {
    uri: process.env.MONGO_URI!,
    dbName: process.env.MONGO_DB_NAME!,
    autoIndex: process.env.MONGO_AUTO_INDEX === 'true',
    retryWrites: process.env.MONGO_RETRY_WRITES === 'true',
  },
}));
