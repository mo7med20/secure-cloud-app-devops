import * as cdk from 'aws-cdk-lib';
import * as apigw from 'aws-cdk-lib/aws-apigateway';
import * as cloudwatch from 'aws-cdk-lib/aws-cloudwatch';
import * as cw_actions from 'aws-cdk-lib/aws-cloudwatch-actions';
import * as ecs from 'aws-cdk-lib/aws-ecs';
import * as events from 'aws-cdk-lib/aws-events';
import * as targets from 'aws-cdk-lib/aws-events-targets';
import * as guardduty from 'aws-cdk-lib/aws-guardduty';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as sns from 'aws-cdk-lib/aws-sns';
import * as subs from 'aws-cdk-lib/aws-sns-subscriptions';
import { NagSuppressions } from 'cdk-nag';
import { Construct } from 'constructs';

export interface ObservabilityStackProps extends cdk.StackProps {
  api: apigw.RestApi;
  recordsLambda: lambda.Function;
  ecsService: ecs.FargateService;
}

export class ObservabilityStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props: ObservabilityStackProps) {
    super(scope, id, props);

    // 1. Amazon GuardDuty Runtime Security for ECS Fargate
    // NOTE: only one detector is allowed per account/region. If one already exists,
    // delete it first or import it instead of creating a new one.
        const enableGuardDuty =
      String(this.node.tryGetContext('enableGuardDuty') ?? 'true') !== 'false';
    if (enableGuardDuty) {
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
    }

    // 2. Security alert topic (target of CloudWatch Alarms + GuardDuty EventBridge rule)
    const alertTopic = new sns.Topic(this, 'SecurityAlertsTopic', {
      displayName: 'MedPay Vault Security Alerts',
      enforceSSL: true,
    });

    // Optional email subscription: npx cdk deploy MedPayObservabilityStack -c alertEmail=you@example.com
    const alertEmail = this.node.tryGetContext('alertEmail');
    if (alertEmail) {
      alertTopic.addSubscription(new subs.EmailSubscription(alertEmail));
    }

    NagSuppressions.addResourceSuppressions(alertTopic, [
      {
        id: 'AwsSolutions-SNS2',
        reason:
          'CloudWatch Alarms and EventBridge cannot publish to topics encrypted with the AWS-managed SNS key; topic carries alert metadata only, TLS is enforced.',
      },
    ]);

    // 3. Metrics used by dashboard and alarms
    const wafBlocked = new cloudwatch.Metric({
      namespace: 'AWS/WAFV2',
      metricName: 'BlockedRequests',
      statistic: 'Sum',
      period: cdk.Duration.minutes(5),
      dimensionsMap: {
        Resource: props.api.deploymentStage.stageArn,
        ResourceType: 'APIGW',
      },
    });

    // 4. Alarms (these are what the Incident Response plan's "Detection" phase relies on)
    const wafSpikeAlarm = new cloudwatch.Alarm(this, 'WafBlockSpikeAlarm', {
      alarmDescription: 'WAF blocked more than 50 requests in 5 minutes (possible attack / scan)',
      metric: wafBlocked,
      threshold: 50,
      evaluationPeriods: 1,
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
    });

    const api5xxAlarm = new cloudwatch.Alarm(this, 'Api5xxAlarm', {
      alarmDescription: 'API Gateway returned more than 5 server errors in 5 minutes',
      metric: props.api.metricServerError({ period: cdk.Duration.minutes(5), statistic: 'Sum' }),
      threshold: 5,
      evaluationPeriods: 1,
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
    });

    const lambdaErrorAlarm = new cloudwatch.Alarm(this, 'RecordsLambdaErrorAlarm', {
      alarmDescription: 'Records Lambda reported errors (possible IAM/KMS denial or exploitation attempt)',
      metric: props.recordsLambda.metricErrors({ period: cdk.Duration.minutes(5), statistic: 'Sum' }),
      threshold: 3,
      evaluationPeriods: 1,
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
    });

    const ecsCpuAlarm = new cloudwatch.Alarm(this, 'EcsCpuHighAlarm', {
      alarmDescription: 'Charge service CPU above 80% for 10 minutes (possible abuse or cryptomining)',
      metric: props.ecsService.metricCpuUtilization({ period: cdk.Duration.minutes(5) }),
      threshold: 80,
      evaluationPeriods: 2,
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
    });

    const alarms = [wafSpikeAlarm, api5xxAlarm, lambdaErrorAlarm, ecsCpuAlarm];
    alarms.forEach((a) => a.addAlarmAction(new cw_actions.SnsAction(alertTopic)));

    // 5. GuardDuty findings with severity >= 7 (HIGH) -> SNS
    new events.Rule(this, 'GuardDutyHighSeverityRule', {
      description: 'Route HIGH/CRITICAL GuardDuty findings to the security alert topic',
      eventPattern: {
        source: ['aws.guardduty'],
        detailType: ['GuardDuty Finding'],
        detail: { severity: [{ numeric: ['>=', 7] }] },
      },
      targets: [new targets.SnsTopic(alertTopic)],
    });

    // 6. Unified CloudWatch Security & Microservice Monitoring Dashboard
    const dashboard = new cloudwatch.Dashboard(this, 'MedPaySecurityDashboard', {
      dashboardName: 'MedPay-DevSecOps-Unified-Dashboard',
    });

    dashboard.addWidgets(
      new cloudwatch.TextWidget({
        markdown:
          '# MedPay Vault - DevSecOps Unified Dashboard\n' +
          'Edge (WAF, API Gateway) | Serverless (Records Lambda) | Containers (Charge on ECS Fargate) | Alarms. ' +
          'Distributed traces: **CloudWatch > X-Ray traces > Service map**.',
        width: 24,
        height: 2,
      })
    );

    dashboard.addWidgets(
      new cloudwatch.GraphWidget({
        title: 'API Gateway Requests & 4XX/5XX',
        left: [
          props.api.metricCount(),
          props.api.metricClientError(),
          props.api.metricServerError(),
        ],
        width: 12,
      }),
      new cloudwatch.GraphWidget({
        title: 'WAF Blocked Requests (Rate Limit / SQLi / Common Rules)',
        left: [wafBlocked],
        width: 12,
      })
    );

    dashboard.addWidgets(
      new cloudwatch.GraphWidget({
        title: 'Records Go Lambda Invocations, Errors & Duration',
        left: [props.recordsLambda.metricInvocations(), props.recordsLambda.metricErrors()],
        right: [props.recordsLambda.metricDuration()],
        width: 12,
      }),
      new cloudwatch.GraphWidget({
        title: 'ECS Fargate Charge Microservice CPU & Memory',
        left: [
          props.ecsService.metricCpuUtilization(),
          props.ecsService.metricMemoryUtilization(),
        ],
        width: 12,
      })
    );

    dashboard.addWidgets(
      new cloudwatch.AlarmStatusWidget({
        title: 'Security & Availability Alarms',
        alarms,
        width: 24,
      })
    );
  }
}