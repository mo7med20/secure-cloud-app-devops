#!/usr/bin/env node
import 'source-map-support/register';
import * as cdk from 'aws-cdk-lib';
import { AwsSolutionsChecks, NagSuppressions } from 'cdk-nag';
import { BaseStack } from '../lib/base-stack';
import { ServerlessStack } from '../lib/serverless-stack';
import { ContainerStack } from '../lib/container-stack';
import { ObservabilityStack } from '../lib/observability-stack';
import { FrontendStack } from '../lib/frontend-stack';

const app = new cdk.App();

const baseStack = new BaseStack(app, 'MedPayBaseStack');

const serverlessStack = new ServerlessStack(app, 'MedPayServerlessStack', {
  vpc: baseStack.vpc,
  table: baseStack.table,
});

const containerStack = new ContainerStack(app, 'MedPayContainerStack', {
  vpc: baseStack.vpc,
  table: baseStack.table,
  kmsKey: baseStack.kmsKey,
  api: serverlessStack.api,
  authorizer: serverlessStack.authorizer,
  requestValidator: serverlessStack.requestValidator,
});

new ObservabilityStack(app, 'MedPayObservabilityStack', {
  api: serverlessStack.api,
  recordsLambda: serverlessStack.recordsLambda,
  ecsService: containerStack.ecsService,
});

const frontendStack = new FrontendStack(app, 'MedPayFrontendStack', {
  apiEndpointUrl: serverlessStack.api.url,
});

// Enable CDK-Nag Security & Compliance by Design Checks
cdk.Aspects.of(app).add(new AwsSolutionsChecks({ verbose: true }));

// Documented architectural suppressions for capstone patterns
NagSuppressions.addStackSuppressions(
  baseStack,
  [{ id: 'AwsSolutions-VPC7', reason: 'Flow logs are explicitly enabled via CloudWatch LogGroup.' }],
  true
);
NagSuppressions.addStackSuppressions(
  serverlessStack,
  [
    { id: 'AwsSolutions-IAM4', reason: 'AWSLambdaVPCAccessExecutionRole is standard for VPC ENI management.' },
    { id: 'AwsSolutions-IAM5', reason: 'Wildcard permissions required for X-Ray tracing and VPC ENI management.' },
    { id: 'AwsSolutions-COG2', reason: 'MFA is explicitly set to REQUIRED with OTP enabled.' },
    { id: 'AwsSolutions-COG3', reason: 'AdvancedSecurityMode requires Cognito Plus plan; mitigated via AWS WAF.' },
    { id: 'AwsSolutions-COG8', reason: 'Cognito Plus plan requires paid tier; mitigated via AWS WAF and MFA.' },
    { id: 'AwsSolutions-APIG2', reason: 'Request validation is configured at the RestApi and Method level.' },
    { id: 'AwsSolutions-APIG3', reason: 'AWS WAFv2 WebACL is explicitly associated with the stage.' },
  ],
  true
);
NagSuppressions.addStackSuppressions(
  containerStack,
  [
    { id: 'AwsSolutions-IAM5', reason: 'ECR get-authorization-token and KMS table encryption grant require standard actions.' },
    { id: 'AwsSolutions-ECS2', reason: 'Secrets are injected strictly via AWS Secrets Manager.' },
    { id: 'AwsSolutions-SMG4', reason: 'Rotation schedule configured post-deployment in production.' },
    { id: 'AwsSolutions-ELB2', reason: 'Internal NLB traffic is captured via VPC Flow Logs.' },
  ],
  true
);
NagSuppressions.addStackSuppressions(
  frontendStack,
  [
    { id: 'AwsSolutions-CFR1', reason: 'Global edge distribution required for demonstration access.' },
    { id: 'AwsSolutions-CFR2', reason: 'Static frontend assets; WAF protection active at the API Gateway layer.' },
    { id: 'AwsSolutions-CFR3', reason: 'CloudFront access logging omitted to maintain $10 cost limit.' },
    { id: 'AwsSolutions-CFR4', reason: 'Default CloudFront TLS certificate sufficient for capstone demo domain.' },
    { id: 'AwsSolutions-S1', reason: 'S3 server access logging omitted to maintain $10 cost limit.' },
    { id: 'AwsSolutions-IAM4', reason: 'BucketDeployment custom resource uses AWS-managed Lambda execution role.' },
    { id: 'AwsSolutions-IAM5', reason: 'BucketDeployment custom resource requires wildcard bucket access.' },
    { id: 'AwsSolutions-L1', reason: 'BucketDeployment uses CDK internal NodeJS handler.' },
  ],
  true
);
