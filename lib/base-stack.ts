import * as cdk from 'aws-cdk-lib';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as kms from 'aws-cdk-lib/aws-kms';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as ssm from 'aws-cdk-lib/aws-ssm';
import { Construct } from 'constructs';

export class BaseStack extends cdk.Stack {
  public readonly vpc: ec2.Vpc;
  public readonly table: dynamodb.Table;
  public readonly kmsKey: kms.Key;

  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    this.kmsKey = new kms.Key(this, 'MedPayMasterKmsKey', {
      enableKeyRotation: true,
      description: 'Customer Managed KMS Key for HIPAA/PCI-DSS Encryption at Rest',
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    const flowLogGroup = new logs.LogGroup(this, 'VpcFlowLogGroup', {
      retention: logs.RetentionDays.ONE_MONTH,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    this.vpc = new ec2.Vpc(this, 'MedPayMultiAzVpc', {
      maxAzs: 2,
      natGateways: 1,
      restrictDefaultSecurityGroup: true,
      subnetConfiguration: [
        { name: 'PublicIngress', subnetType: ec2.SubnetType.PUBLIC, cidrMask: 24 },
        { name: 'PrivateApp', subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS, cidrMask: 24 },
        { name: 'IsolatedData', subnetType: ec2.SubnetType.PRIVATE_ISOLATED, cidrMask: 28 },
      ],
      flowLogs: {
        cloudwatch: {
          destination: ec2.FlowLogDestination.toCloudWatchLogs(flowLogGroup),
          trafficType: ec2.FlowLogTrafficType.ALL,
        },
      },
    });

    this.table = new dynamodb.Table(this, 'MedPayRecordsTable', {
      partitionKey: { name: 'id', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      encryption: dynamodb.TableEncryption.CUSTOMER_MANAGED,
      encryptionKey: this.kmsKey,
      pointInTimeRecoverySpecification: { pointInTimeRecoveryEnabled: true },
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    cdk.Tags.of(this.table).add('Backup', 'True');
    cdk.Tags.of(this.table).add('Compliance', 'HIPAA-PCI-GDPR');

    // Export parameters to SSM so Member 4's Terraform code can reference them
    new ssm.StringParameter(this, 'SsmVpcId', {
      parameterName: '/medpay/network/vpc-id',
      stringValue: this.vpc.vpcId,
    });

    new ssm.StringParameter(this, 'SsmTableArn', {
      parameterName: '/medpay/db/table-arn',
      stringValue: this.table.tableArn,
    });
  }
}
