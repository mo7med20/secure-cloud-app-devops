import * as cdk from 'aws-cdk-lib';
import * as apigw from 'aws-cdk-lib/aws-apigateway';
import * as cloudwatch from 'aws-cdk-lib/aws-cloudwatch';
import * as ecs from 'aws-cdk-lib/aws-ecs';
import * as guardduty from 'aws-cdk-lib/aws-guardduty';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import { Construct } from 'constructs';

export interface ObservabilityStackProps extends cdk.StackProps {
  api: apigw.RestApi;
  recordsLambda: lambda.Function;
  ecsService: ecs.FargateService;
}

export class ObservabilityStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props: ObservabilityStackProps) {
    super(scope, id, props);

    // 1. Amazon GuardDuty Runtime Security for ECS & Serverless
    new guardduty.CfnDetector(this, 'MedPayGuardDutyRuntimeDetector', {
      enable: true,
      features: [
        {
          name: 'RUNTIME_MONITORING',
          status: 'ENABLED',
          additionalConfiguration: [
            { name: 'ECS_FARGATE_AGENT_MANAGEMENT', status: 'ENABLED' },
          ],
        },
      ],
    });

    // 2. Unified CloudWatch Security & Microservice Monitoring Dashboard
    const dashboard = new cloudwatch.Dashboard(this, 'MedPaySecurityDashboard', {
      dashboardName: 'MedPay-DevSecOps-Unified-Dashboard',
    });

    dashboard.addWidgets(
      new cloudwatch.GraphWidget({
        title: 'API Gateway Total Requests & 4XX/5XX Security Blocks',
        left: [
          props.api.metricCount(),
          props.api.metricClientError(),
          props.api.metricServerError(),
        ],
      }),
      new cloudwatch.GraphWidget({
        title: 'Records Go Lambda Invocations, Errors & Duration',
        left: [props.recordsLambda.metricInvocations(), props.recordsLambda.metricErrors()],
        right: [props.recordsLambda.metricDuration()],
      }),
      new cloudwatch.GraphWidget({
        title: 'ECS Fargate Charge Microservice CPU & Memory Utilization',
        left: [
          props.ecsService.metricCpuUtilization(),
          props.ecsService.metricMemoryUtilization(),
        ],
      })
    );
  }
}
