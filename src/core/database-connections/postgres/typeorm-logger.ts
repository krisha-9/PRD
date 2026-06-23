import { Logger as TypeOrmLogger, QueryRunner } from 'typeorm';
import { Logger } from 'winston';

export class TypeOrmWinstonLogger implements TypeOrmLogger {
  constructor(private readonly winstonLogger: Logger) {}

  logQuery(query: string, parameters?: any[], _queryRunner?: QueryRunner) {
    const formattedParams = parameters && parameters.length ? ` -- Parameters: ${JSON.stringify(parameters)}` : '';
    this.winstonLogger.debug(`[TypeORM Query] ${query}${formattedParams}`);
  }

  logQueryError(error: string | Error, query: string, parameters?: any[], _queryRunner?: QueryRunner) {
    const formattedParams = parameters && parameters.length ? ` -- Parameters: ${JSON.stringify(parameters)}` : '';
    const errMessage = error instanceof Error ? error.message : error;
    this.winstonLogger.error(`[TypeORM Error] ${errMessage} -- Query: ${query}${formattedParams}`);
  }

  logQuerySlow(time: number, query: string, parameters?: any[], _queryRunner?: QueryRunner) {
    const formattedParams = parameters && parameters.length ? ` -- Parameters: ${JSON.stringify(parameters)}` : '';
    this.winstonLogger.warn(`[TypeORM Slow Query] (${time}ms) -- Query: ${query}${formattedParams}`);
  }

  logSchemaBuild(message: string, _queryRunner?: QueryRunner) {
    this.winstonLogger.info(`[TypeORM Schema Build] ${message}`);
  }

  logMigration(message: string, _queryRunner?: QueryRunner) {
    this.winstonLogger.info(`[TypeORM Migration] ${message}`);
  }

  log(level: 'log' | 'info' | 'warn', message: any, _queryRunner?: QueryRunner) {
    if (level === 'warn') {
      this.winstonLogger.warn(`[TypeORM Log] ${message}`);
    } else {
      this.winstonLogger.info(`[TypeORM Log] ${message}`);
    }
  }
}
