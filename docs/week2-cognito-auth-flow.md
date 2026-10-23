# Week 2 Deliverable: Cognito OAuth/OIDC, RBAC & ABAC Authentication Flow

## 1. Authentication Flow Steps
1. **User Sign-In & MFA:** Client authenticates against `MedPayUserPool` using email, a 12+ character complex password, and mandatory TOTP Multi-Factor Authentication.
2. **OAuth 2.0 / OIDC Token Issuance:** `MedPayOidcClient` issues a cryptographically signed OIDC ID Token and Access Token (JWT) containing:
   - **RBAC Claim (`cognito:groups`):** Membership in `Doctors` or `Patients`.
   - **ABAC Claim (`custom:department`):** Department attribute (e.g., `Cardiology`, `Billing`).
3. **API Gateway Edge Enforcement:** `CognitoJwtAuthorizer` validates the JWT signature, expiration (`exp`), and audience (`aud`) before invoking backend compute.
4. **Fine-Grained Authorization in Go Lambda:** `src/lambda-functions/records/main.go` extracts `cognito:groups` and `custom:department` from `req.RequestContext.Authorizer["claims"]` to enforce role-based and attribute-based data access.
