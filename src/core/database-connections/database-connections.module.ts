import { Module } from '@nestjs/common';
import { PostgresConnectionModule } from './postgres/postgres-connection.module';
import { MongoConnectionModule } from './mongo/mongo-connection.module';
import { RedisConnectionModule } from './redis/redis-connection.module';
import { ElasticsearchConnectionModule } from './elasticsearch/elasticsearch-connection.module';

@Module({
  imports: [
    PostgresConnectionModule,
    MongoConnectionModule,
    RedisConnectionModule,
    ElasticsearchConnectionModule,
  ],
  exports: [
    PostgresConnectionModule,
    MongoConnectionModule,
    RedisConnectionModule,
    ElasticsearchConnectionModule,
  ],
})
export class DatabaseConnectionsModule {}
