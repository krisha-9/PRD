import { registerAs } from '@nestjs/config';

export interface ElasticsearchConfig {
  node: string;
  auth?: {
    username?: string;
    password?: string;
  };
  requestTimeout: number;
  propertiesIndex: string;
  leadsIndex: string;
  customersIndex: string;
  auditIndex: string;
}

export default registerAs('elasticsearch', (): ElasticsearchConfig => {
  const username = process.env.ELASTICSEARCH_USERNAME;
  const password = process.env.ELASTICSEARCH_PASSWORD;

  return {
    node: process.env.ELASTICSEARCH_NODE!,
    auth: username || password ? { username, password } : undefined,
    requestTimeout: parseInt(process.env.ELASTICSEARCH_TIMEOUT!, 10),
    propertiesIndex: process.env.ELASTICSEARCH_INDEX_PROPERTIES!,
    leadsIndex: process.env.ELASTICSEARCH_INDEX_LEADS!,
    customersIndex: process.env.ELASTICSEARCH_INDEX_CUSTOMERS!,
    auditIndex: process.env.ELASTICSEARCH_INDEX_AUDIT!,
  };
});
