import { registerAs } from '@nestjs/config';

export interface SwaggerConfig {
  title: string;
  description: string;
  version: string;
  bearerAuth: boolean;
  tags: string[];
}

export default registerAs('swagger', (): SwaggerConfig => {
  const defaultTags = [
    'Authentication',
    'Users & Settings',
    'CRM',
    'Property Inventory',
    'Booking',
    'Finance',
    'Audit',
    'Notifications',
    'AI & Predictions',
    'Search',
    'Files',
    'Reports',
  ];

  const envTags = process.env.SWAGGER_TAGS
    ? process.env.SWAGGER_TAGS.split(',').map((t) => t.trim())
    : defaultTags;

  return {
    title: process.env.SWAGGER_TITLE!,
    description: process.env.SWAGGER_DESCRIPTION!,
    version: process.env.SWAGGER_VERSION!,
    bearerAuth: process.env.SWAGGER_BEARER_AUTH === 'true',
    tags: envTags,
  };
});
