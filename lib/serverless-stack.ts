import * as cdk from 'aws-cdk-lib';
import * as apigw from 'aws-cdk-lib/aws-apigateway';
import * as cognito from 'aws-cdk-lib/aws-cognito';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as wafv2 from 'aws-cdk-lib/aws-wafv2';
import { Construct } from 'constructs';
import * as path from 'path';

export interface ServerlessStackProps extends cdk.StackProps {
  vpc: ec2.Vpc;
  table: dynamodb.Table;
}

export class ServerlessStack extends cdk.Stack {
  public readonly api: apigw.RestApi;
  public readonly recordsLambda: lambda.Function;
  public readonly authorizer: apigw.CognitoUserPoolsAuthorizer;
  public readonly requestValidator: apigw.RequestValidator;
  public readonly userPool: cognito.UserPool;
  public readonly userPoolClient: cognito.UserPoolClient;

  constructor(scope: Construct, id: string, props: ServerlessStackProps) {
    super(scope, id, props);

    // 1. Cognito Identity (OAuth/OIDC + RBAC Groups + ABAC Custom Attributes)
    const userPool = new cognito.UserPool(this, 'MedPayUserPool', {
      selfSignUpEnabled: false,
      signInAliases: { email: true },
      mfa: cognito.Mfa.REQUIRED,
      mfaSecondFactor: { sms: false, otp: true },
      passwordPolicy: {
        minLength: 12,
        requireLowercase: true,
        requireUppercase: true,
        requireDigits: true,
        requireSymbols: true,
      },
      customAttributes: {
        department: new cognito.StringAttribute({ mutable: true }), // ABAC attribute
      },
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });
    this.userPool = userPool;

    this.userPoolClient = userPool.addClient('MedPayOidcClient', {
      oAuth: {
        flows: { authorizationCodeGrant: true },
        scopes: [cognito.OAuthScope.OPENID, cognito.OAuthScope.EMAIL, cognito.OAuthScope.PROFILE],
      },
      authFlows: {
        userPassword: true,
        adminUserPassword: true,
      },
    });

    // RBAC Groups
    new cognito.CfnUserPoolGroup(this, 'DoctorsRbacGroup', {
      userPoolId: userPool.userPoolId,
      groupName: 'Doctors',
      description: 'RBAC group with clinical read/write privileges',
    });

    new cognito.CfnUserPoolGroup(this, 'PatientsRbacGroup', {
      userPoolId: userPool.userPoolId,
      groupName: 'Patients',
      description: 'RBAC group restricted to own patient records',
    });

    // 2. Least-Privilege IAM Role for Go Lambda
    const lambdaRole = new iam.Role(this, 'RecordsLambdaLeastPrivRole', {
      assumedBy: new iam.ServicePrincipal('lambda.amazonaws.com'),
      description: 'Least-privilege execution role for Records Go Lambda',
    });

    lambdaRole.addToPolicy(
      new iam.PolicyStatement({
        effect: iam.Effect.ALLOW,
        actions: ['dynamodb:GetItem', 'dynamodb:Query'],
        resources: [props.table.tableArn],
      })
    );

    lambdaRole.addManagedPolicy(
      iam.ManagedPolicy.fromAwsManagedPolicyName('service-role/AWSLambdaVPCAccessExecutionRole')
    );

    // 3. Go Lambda Function (/records) with X-Ray Tracing
    this.recordsLambda = new lambda.Function(this, 'RecordsGoFunction', {
      runtime: lambda.Runtime.PROVIDED_AL2023,
      handler: 'bootstrap',
      code: lambda.Code.fromAsset(path.join(__dirname, '../dist/records')),
      vpc: props.vpc,
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS },
      role: lambdaRole,
      tracing: lambda.Tracing.ACTIVE, // AWS X-Ray enabled
      environment: {
        TABLE_NAME: props.table.tableName,
      },
    });

    // 4. API Gateway with Access Logging, X-Ray Tracing & Request Input Validation
    const apiAccessLogs = new logs.LogGroup(this, 'ApiGatewayAccessLogs', {
      retention: logs.RetentionDays.ONE_MONTH,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    this.api = new apigw.RestApi(this, 'MedPaySecureApi', {
      restApiName: 'MedPay-Secure-API',
      deployOptions: {
        stageName: 'v1',
        tracingEnabled: true, // AWS X-Ray enabled
        loggingLevel: apigw.MethodLoggingLevel.INFO,
        dataTraceEnabled: false,
        accessLogDestination: new apigw.LogGroupLogDestination(apiAccessLogs),
        accessLogFormat: apigw.AccessLogFormat.jsonWithStandardFields(),
      },
      defaultCorsPreflightOptions: {
        allowOrigins: apigw.Cors.ALL_ORIGINS,
        allowMethods: ['GET', 'POST', 'OPTIONS'],
        allowHeaders: [
          'Content-Type',
          'X-Amz-Date',
          'Authorization',
          'X-Api-Key',
          'X-Amz-Security-Token',
        ],
      },
    });

    // Gateway Responses for CORS on 4XX and 5XX responses (WAF blocks, validation errors, 401s)
    this.api.addGatewayResponse('Default4xxWithCors', {
      type: apigw.ResponseType.DEFAULT_4XX,
      responseHeaders: {
        'Access-Control-Allow-Origin': "'*'",
        'Access-Control-Allow-Headers': "'Content-Type,Authorization,X-Amz-Date,X-Api-Key,X-Amz-Security-Token'",
        'Access-Control-Allow-Methods': "'GET,POST,OPTIONS'",
      },
    });

    this.api.addGatewayResponse('Default5xxWithCors', {
      type: apigw.ResponseType.DEFAULT_5XX,
      responseHeaders: {
        'Access-Control-Allow-Origin': "'*'",
        'Access-Control-Allow-Headers': "'Content-Type,Authorization,X-Amz-Date,X-Api-Key,X-Amz-Security-Token'",
        'Access-Control-Allow-Methods': "'GET,POST,OPTIONS'",
      },
    });

    this.requestValidator = new apigw.RequestValidator(this, 'StrictInputValidator', {
      restApi: this.api,
      validateRequestBody: true,
      validateRequestParameters: true,
    });

    this.authorizer = new apigw.CognitoUserPoolsAuthorizer(this, 'CognitoJwtAuthorizer', {
      cognitoUserPools: [userPool],
    });

    const recordsResource = this.api.root.addResource('records');
    recordsResource.addMethod('GET', new apigw.LambdaIntegration(this.recordsLambda), {
      authorizer: this.authorizer,
      authorizationType: apigw.AuthorizationType.COGNITO,
      requestParameters: {
        'method.request.querystring.patient_id': true,
      },
      requestValidator: this.requestValidator,
    });

    // 5. AWS WAFv2 (Rate Limiting + Managed SQLi & OWASP Common Rule Sets)
    const webAcl = new wafv2.CfnWebACL(this, 'MedPayApiWafAcl', {
      defaultAction: { allow: {} },
      scope: 'REGIONAL',
      visibilityConfig: {
        cloudWatchMetricsEnabled: true,
        metricName: 'MedPayWafMetrics',
        sampledRequestsEnabled: true,
      },
      rules: [
        {
          name: 'RateLimitRule100Per5Min',
          priority: 1,
          action: { block: {} },
          statement: {
            rateBasedStatement: {
              limit: 100,
              aggregateKeyType: 'IP',
            },
          },
          visibilityConfig: {
            cloudWatchMetricsEnabled: true,
            metricName: 'RateLimitRule',
            sampledRequestsEnabled: true,
          },
        },
        {
          name: 'AWSManagedRulesSQLiRuleSet',
          priority: 2,
          overrideAction: { none: {} },
          statement: {
            managedRuleGroupStatement: {
              vendorName: 'AWS',
              name: 'AWSManagedRulesSQLiRuleSet',
            },
          },
          visibilityConfig: {
            cloudWatchMetricsEnabled: true,
            metricName: 'SQLiRuleSet',
            sampledRequestsEnabled: true,
          },
        },
        {
          name: 'AWSManagedRulesCommonRuleSet',
          priority: 3,
          overrideAction: { none: {} },
          statement: {
            managedRuleGroupStatement: {
              vendorName: 'AWS',
              name: 'AWSManagedRulesCommonRuleSet',
            },
          },
          visibilityConfig: {
            cloudWatchMetricsEnabled: true,
            metricName: 'CommonRuleSet',
            sampledRequestsEnabled: true,
          },
        },
      ],
    });

    new wafv2.CfnWebACLAssociation(this, 'ApiWafAssociation', {
      resourceArn: this.api.deploymentStage.stageArn,
      webAclArn: webAcl.attrArn,
    });

    // Stack Outputs for Frontend Configuration and Live AWS Testing
    new cdk.CfnOutput(this, 'UserPoolIdOutput', {
      value: userPool.userPoolId,
      description: 'Cognito User Pool ID',
      exportName: 'MedPayUserPoolId',
    });

    new cdk.CfnOutput(this, 'UserPoolClientIdOutput', {
      value: this.userPoolClient.userPoolClientId,
      description: 'Cognito User Pool Client ID',
      exportName: 'MedPayUserPoolClientId',
    });

    new cdk.CfnOutput(this, 'ApiEndpointOutput', {
      value: this.api.url,
      description: 'API Gateway Live Endpoint URL',
      exportName: 'MedPayApiEndpoint',
    });
  }
}
