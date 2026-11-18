import * as cdk from 'aws-cdk-lib';
import * as apigw from 'aws-cdk-lib/aws-apigateway';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import * as ecr from 'aws-cdk-lib/aws-ecr';
import * as ecs from 'aws-cdk-lib/aws-ecs';
import * as elbv2 from 'aws-cdk-lib/aws-elasticloadbalancingv2';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as kms from 'aws-cdk-lib/aws-kms';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as secretsmanager from 'aws-cdk-lib/aws-secretsmanager';
import { Construct } from 'constructs';

export interface ContainerStackProps extends cdk.StackProps {
  vpc: ec2.Vpc;
  table: dynamodb.Table;
  kmsKey: kms.Key;
  api: apigw.RestApi;
  authorizer: apigw.CognitoUserPoolsAuthorizer;
  requestValidator: apigw.RequestValidator;
}

export class ContainerStack extends cdk.Stack {
  public readonly ecsService: ecs.FargateService;
  public readonly ecrRepo: ecr.Repository;

  constructor(scope: Construct, id: string, props: ContainerStackProps) {
    super(scope, id, props);

    // Import KMS key to avoid cross-stack circular dependency on key resource policy
    const kmsKey = kms.Key.fromKeyArn(this, 'ImportedKmsKey', props.kmsKey.keyArn);

    // 1. Amazon ECR Repository with Automated Image Scanning on Push & KMS Encryption
    this.ecrRepo = new ecr.Repository(this, 'MedPayChargeRepo', {
      repositoryName: 'medpay-charge-service',
      imageScanOnPush: true,
      encryption: ecr.RepositoryEncryption.KMS,
      encryptionKey: kmsKey,
      imageTagMutability: ecr.TagMutability.IMMUTABLE,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
       emptyOnDelete: true,
    });
    this.ecrRepo.addLifecycleRule({
      maxImageCount: 30,
      description: 'Retain last 30 container images to optimize storage costs',
    });

    // 2. AWS Secrets Manager for Runtime Container Secrets Injection
    const paymentGatewaySecret = new secretsmanager.Secret(this, 'PaymentGatewaySecret', {
      secretName: 'medpay/production/payment-gateway-key',
      encryptionKey: kmsKey,
      generateSecretString: {
        secretStringTemplate: JSON.stringify({ provider: 'stripe-pci-vault' }),
        generateStringKey: 'apiKey',
        excludePunctuation: true,
      },
    });

    // 3. ECS Cluster with Enhanced Container Insights Enabled
    const cluster = new ecs.Cluster(this, 'MedPayEcsCluster', {
      vpc: props.vpc,
      containerInsightsV2: ecs.ContainerInsights.ENHANCED,
    });

    // 4. Fargate Task Definition (Non-Root + Secrets Injection + X-Ray Sidecar)
    const taskDef = new ecs.FargateTaskDefinition(this, 'ChargeTaskDef', {
      memoryLimitMiB: 512,
      cpu: 256,
    });
        // Allow the ECS agent (execution role) to decrypt the KMS-encrypted secret
    taskDef.obtainExecutionRole().addToPrincipalPolicy(
      new iam.PolicyStatement({
        effect: iam.Effect.ALLOW,
        actions: ['kms:Decrypt', 'kms:DescribeKey'],
        resources: [kmsKey.keyArn],
        conditions: {
          StringEquals: { 'kms:ViaService': `secretsmanager.${this.region}.amazonaws.com` },
        },
      })
    );
    
    taskDef.taskRole.addToPrincipalPolicy(
      new iam.PolicyStatement({
        effect: iam.Effect.ALLOW,
        actions: ['xray:PutTraceSegments', 'xray:PutTelemetryRecords'],
        resources: ['*'],
      })
    );

    const logGroup = new logs.LogGroup(this, 'ChargeContainerLogs', {
      retention: logs.RetentionDays.ONE_MONTH,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    const imageTag = this.node.tryGetContext('imageTag') ?? 'latest';

    const appContainer = taskDef.addContainer('ChargeGoContainer', {
      image: ecs.ContainerImage.fromEcrRepository(this.ecrRepo, imageTag),
      readonlyRootFilesystem: true,
      user: '65532:65532',
      secrets: {
        PAYMENT_GATEWAY_SECRET: ecs.Secret.fromSecretsManager(paymentGatewaySecret, 'apiKey'),
      },
      logging: ecs.LogDrivers.awsLogs({
        streamPrefix: 'charge-service',
        logGroup,
      }),
    });
    appContainer.addPortMappings({ containerPort: 8080 });

    // AWS X-Ray Daemon Sidecar for Distributed Microservice Tracing
    taskDef.addContainer('XRayDaemonSidecar', {
      image: ecs.ContainerImage.fromRegistry('public.ecr.aws/xray/aws-xray-daemon:latest'),
      cpu: 32,
      memoryReservationMiB: 256,
      logging: ecs.LogDrivers.awsLogs({
        streamPrefix: 'xray-daemon',
        logGroup,
      }),
    });

    // 5. Strict Network Policy via Isolated Security Group
    const containerSg = new ec2.SecurityGroup(this, 'ChargeContainerSecurityGroup', {
      vpc: props.vpc,
      allowAllOutbound: false,
      description: 'Strict network policy isolating Charge ECS tasks',
    });

    containerSg.addIngressRule(
      ec2.Peer.ipv4(props.vpc.vpcCidrBlock),
      ec2.Port.tcp(8080),
      'Allow internal VPC traffic on port 8080 only'
    );
    containerSg.addEgressRule(
      ec2.Peer.anyIpv4(),
      ec2.Port.tcp(443),
      'Allow outbound HTTPS to AWS APIs (ECR, Secrets Manager, DynamoDB, X-Ray)'
    );
      const desiredCount = Number(this.node.tryGetContext('desiredCount') ?? 2);

    this.ecsService = new ecs.FargateService(this, 'ChargeFargateService', {
      cluster,
      taskDefinition: taskDef,
       desiredCount,
      securityGroups: [containerSg],
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS },
      assignPublicIp: false,
      circuitBreaker: { rollback: true },
      minHealthyPercent: 100,
      maxHealthyPercent: 200,
    });

    // 6. Internal NLB + API Gateway VPC Link to Private ECS Service
    const nlb = new elbv2.NetworkLoadBalancer(this, 'InternalChargeNlb', {
      vpc: props.vpc,
      internetFacing: false,
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS },
    });

    const listener = nlb.addListener('NlbTcpListener', { port: 8080 });
    listener.addTargets('EcsChargeTargets', {
      port: 8080,
      targets: [this.ecsService],
      healthCheck: {
        path: '/health',
        protocol: elbv2.Protocol.HTTP,
      },
    });

    const vpcLink = new apigw.VpcLink(this, 'MedPayPrivateVpcLink', {
      targets: [nlb],
    });

    const chargeModel = props.api.addModel('ChargePayloadModel', {
      contentType: 'application/json',
      modelName: 'ChargePayloadModel',
      schema: {
        schema: apigw.JsonSchemaVersion.DRAFT4,
        title: 'ChargePayload',
        type: apigw.JsonSchemaType.OBJECT,
        required: ['patient_id', 'amount', 'currency'],
        properties: {
          patient_id: { type: apigw.JsonSchemaType.STRING, minLength: 3, maxLength: 36 },
          amount: { type: apigw.JsonSchemaType.NUMBER, minimum: 0.01 },
          currency: { type: apigw.JsonSchemaType.STRING, enum: ['USD', 'EUR'] },
        },
      },
    });

    const chargeResource = props.api.root.addResource('charge');
    chargeResource.addMethod(
      'POST',
      new apigw.Integration({
        type: apigw.IntegrationType.HTTP_PROXY,
        integrationHttpMethod: 'POST',
        uri: `http://${nlb.loadBalancerDnsName}:8080/charge`,
        options: {
          connectionType: apigw.ConnectionType.VPC_LINK,
          vpcLink,
        },
      }),
      {
        authorizer: props.authorizer,
        authorizationType: apigw.AuthorizationType.COGNITO,
        requestModels: { 'application/json': chargeModel },
        requestValidator: props.requestValidator,
      }
    );
  }
}
