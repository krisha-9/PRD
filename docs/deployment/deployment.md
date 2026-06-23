# Deployment & AWS Cloud Architecture

This document describes the production cloud architecture, Terraform IaC structures, and the CI/CD pipeline configuration.

---

## 1. AWS Cloud Architecture

The platform is deployed in a secure, multi-Availability Zone (Multi-AZ) VPC using AWS managed services.

```mermaid
graph TD
    User([Clients / Mobile]) -->|HTTPS| Route53[AWS Route 53]
    Route53 --> WAF[AWS WAF]
    WAF --> ALB[Application Load Balancer]
    
    subgraph VPC [AWS VPC - 10.0.0.0/16]
        subgraph PublicSubnets [Public Subnets]
            ALB
            NAT[NAT Gateways]
        end

        subgraph PrivateSubnets [Private App Subnets]
            ECS[AWS ECS Fargate Cluster]
            CRM_Task[CRM Service Task]
            Fin_Task[Finance Service Task]
            AI_Task[LangGraph AI Task]
            ECS --> CRM_Task
            ECS --> Fin_Task
            ECS --> AI_Task
        end

        subgraph DataSubnets [Isolated Data Subnets]
            RDS[(AWS RDS Aurora Postgres)]
            Redis[(ElastiCache Redis)]
            OpenSearch[(OpenSearch ES)]
            DocDB[(DocumentDB Mongo)]
        end
    end

    CRM_Task --> RDS
    CRM_Task --> Redis
    Fin_Task --> RDS
    AI_Task --> DocDB
    AI_Task --> OpenSearch
    CRM_Task --> S3[Amazon S3 Buckets]
```

### Infrastructure Core Services:
1.  **AWS ECS (Fargate):** Runs the Dockerized NestJS core in a serverless container environment. Scaled horizontally based on CPU Utilisation (>70%) and Memory Utilisation (>80%).
2.  **AWS RDS Aurora (PostgreSQL):** PostgreSQL engine supporting Multi-AZ clustering and dynamic Read Replicas to scale read performance.
3.  **AWS ElastiCache (Redis):** Managed Redis cluster for job queues (BullMQ) and shared query result caches.
4.  **AWS OpenSearch Service:** Managed Elasticsearch implementation handling search queries.
5.  **AWS DocumentDB:** MongoDB-compatible database storing audit logs and document analysis.
6.  **AWS Secrets Manager:** Encrypts and rotates database and API secrets.

---

## 2. Terraform Infrastructure Layout (`infrastructure/`)

The infrastructure is provisioned programmatically using Terraform.

```text
infrastructure/
├── main.tf                 # Global orchestrator registering providers
├── variables.tf            # Variables configuration (region, env, instances)
├── outputs.tf              # DNS, DB host outputs
├── backend.tf              # S3 State storage definition
│
└── modules/
    ├── vpc/                # Subnets, Route Tables, NAT Gateways configuration
    ├── ecs/                # ECS Cluster, Task Definitions, ALB configuration
    ├── rds/                # Aurora DB Cluster, schemas, replicas configuration
    ├── elasticache/        # Redis nodes, replication groups configuration
    ├── opensearch/         # OpenSearch cluster domain configurations
    └── s3/                 # Private/Public S3 bucket and KMS encryption keys
```

---

## 3. GitHub Actions CI/CD Pipeline

We deploy container builds automatically on merges to the `main` branch.

### Workflow Configuration: `.github/workflows/deploy.yml`
```yaml
name: Deploy Monolith to AWS ECS

on:
  push:
    branches:
      - main

permissions:
  id-token: write
  contents: read

jobs:
  validate-and-test:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout Source Code
        uses: actions/checkout@v3

      - name: Setup Node.js Environment
        uses: actions/setup-node@v3
        with:
          node-version: 18
          cache: 'npm'
          cache-dependency-path: 'core/package-lock.json'

      - name: Install Monolith Dependencies
        run: npm ci --prefix core

      - name: Run Linters
        run: npm run lint --prefix core

      - name: Run Test Suite
        run: npm run test --prefix core

  build-and-deploy:
    needs: validate-and-test
    runs-on: ubuntu-latest
    steps:
      - name: Checkout Source Code
        uses: actions/checkout@v3

      - name: Configure AWS Credentials
        uses: aws-actions/configure-aws-credentials@v2
        with:
          role-to-assume: arn:aws:iam::123456789012:role/github-actions-ecs-deploy
          aws-region: us-east-1

      - name: Login to Amazon ECR
        id: login-ecr
        uses: aws-actions/amazon-ecr-login@v1

      - name: Build, Tag, and Push Docker Image
        id: build-image
        env:
          ECR_REGISTRY: ${{ steps.login-ecr.outputs.registry }}
          ECR_REPOSITORY: real-estate-monolith-core
          IMAGE_TAG: ${{ github.sha }}
        run: |
          docker build -t $ECR_REGISTRY/$ECR_REPOSITORY:$IMAGE_TAG -t $ECR_REGISTRY/$ECR_REPOSITORY:latest -f deployments/Dockerfile.core .
          docker push $ECR_REGISTRY/$ECR_REPOSITORY:$IMAGE_TAG
          docker push $ECR_REGISTRY/$ECR_REPOSITORY:latest
          echo "image=$ECR_REGISTRY/$ECR_REPOSITORY:$IMAGE_TAG" >> $GITHUB_OUTPUT

      - name: Deploy Amazon ECS Task Definition
        uses: aws-actions/amazon-ecs-deploy-task-definition@v1
        with:
          task-definition: deployments/ecs-task-def.json
          service: real-estate-backend-service
          cluster: real-estate-production-cluster
          image: ${{ steps.build-image.outputs.image }}
          wait-for-service-stability: true
```
