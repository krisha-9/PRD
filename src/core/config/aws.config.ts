import { registerAs } from '@nestjs/config';

export interface AwsConfig {
  region: string;
  credentials: {
    accessKeyId: string;
    secretAccessKey: string;
  };
  s3: {
    bucket: string;
    cloudfrontUrl?: string;
    documentsBucket: string;
    agreementsBucket: string;
    customerFilesBucket: string;
    constructionFilesBucket: string;
  };
  textract: {
    region: string;
  };
}

export default registerAs('aws', (): AwsConfig => ({
  region: process.env.AWS_REGION!,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
  },
  s3: {
    bucket: process.env.AWS_S3_BUCKET!,
    cloudfrontUrl: process.env.AWS_CLOUDFRONT_URL || undefined,
    documentsBucket: process.env.AWS_S3_DOCUMENTS_BUCKET!,
    agreementsBucket: process.env.AWS_S3_AGREEMENTS_BUCKET!,
    customerFilesBucket: process.env.AWS_S3_CUSTOMER_FILES_BUCKET!,
    constructionFilesBucket: process.env.AWS_S3_CONSTRUCTION_FILES_BUCKET!,
  },
  textract: {
    region: process.env.AWS_TEXTRACT_REGION!,
  },
}));
