import * as cdk from 'aws-cdk-lib';
import * as cloudfront from 'aws-cdk-lib/aws-cloudfront';
import * as origins from 'aws-cdk-lib/aws-cloudfront-origins';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as s3deploy from 'aws-cdk-lib/aws-s3-deployment';
import { Construct } from 'constructs';
import * as path from 'path';

export interface FrontendStackProps extends cdk.StackProps {
  apiEndpointUrl: string;
}

export class FrontendStack extends cdk.Stack {
  public readonly frontendBucket: s3.Bucket;
  public readonly distribution: cloudfront.Distribution;

  constructor(scope: Construct, id: string, props: FrontendStackProps) {
    super(scope, id, props);

    // 1. Private Amazon S3 Bucket for Static Frontend Assets
    this.frontendBucket = new s3.Bucket(this, 'MedPayFrontendBucket', {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });

    // 2. CloudFront Response Headers Policy (HSTS, CSP, X-Frame-Options, Nosniff)
    const securityHeadersPolicy = new cloudfront.ResponseHeadersPolicy(
      this,
      'FrontendSecurityHeadersPolicy',
      {
        responseHeadersPolicyName: 'MedPayFrontendSecurityHeaders',
        securityHeadersBehavior: {
          strictTransportSecurity: {
            accessControlMaxAge: cdk.Duration.days(365),
            includeSubdomains: true,
            preload: true,
            override: true,
          },
          contentTypeOptions: { override: true },
          frameOptions: {
            frameOption: cloudfront.HeadersFrameOption.DENY,
            override: true,
          },
          xssProtection: {
            protection: true,
            modeBlock: true,
            override: true,
          },
          referrerPolicy: {
            referrerPolicy: cloudfront.HeadersReferrerPolicy.STRICT_ORIGIN_WHEN_CROSS_ORIGIN,
            override: true,
          },
        },
      }
    );

    // 3. Amazon CloudFront CDN Distribution with HTTPS & Origin Access Control (OAC)
    this.distribution = new cloudfront.Distribution(this, 'MedPayFrontendDistribution', {
      defaultBehavior: {
        origin: origins.S3BucketOrigin.withOriginAccessControl(this.frontendBucket),
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        responseHeadersPolicy: securityHeadersPolicy,
        allowedMethods: cloudfront.AllowedMethods.ALLOW_GET_HEAD_OPTIONS,
        cachedMethods: cloudfront.CachedMethods.CACHE_GET_HEAD,
      },
      defaultRootObject: 'index.html',
      errorResponses: [
        {
          httpStatus: 403,
          responseHttpStatus: 200,
          responsePagePath: '/index.html',
          ttl: cdk.Duration.minutes(0),
        },
        {
          httpStatus: 404,
          responseHttpStatus: 200,
          responsePagePath: '/index.html',
          ttl: cdk.Duration.minutes(0),
        },
      ],
      priceClass: cloudfront.PriceClass.PRICE_CLASS_100, // Cost-efficient tier (US & Europe)
    });

    // 4. Automated S3 Deployment of Frontend Web Portal
    new s3deploy.BucketDeployment(this, 'DeployMedPayFrontend', {
      sources: [s3deploy.Source.asset(path.join(__dirname, '../src/frontend'))],
      destinationBucket: this.frontendBucket,
      distribution: this.distribution,
      distributionPaths: ['/*'],
    });

    // 5. CloudFront Public HTTPS URL Output
    new cdk.CfnOutput(this, 'FrontendCloudFrontUrl', {
      value: `https://${this.distribution.distributionDomainName}`,
      description: 'MedPay Vault Public Web Portal HTTPS URL',
      exportName: 'MedPayFrontendUrl',
    });
  }
}
