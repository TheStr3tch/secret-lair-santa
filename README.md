# Secret Lair Santa

A private, mobile-first Magic-themed gift exchange for a six-person gaming pod. Participants complete a structured profile, the organizer sees only readiness status, and each private participant link reveals only the assigned recipient after the draw.

## Architecture

- React, TypeScript, and Vite frontend
- Private S3 origin behind CloudFront
- API Gateway HTTP API and a TypeScript Lambda
- DynamoDB single-table storage with TTL
- AWS SAM infrastructure in `us-east-2`

The application deliberately has no endpoint that lists every profile or assignment. The organizer dashboard receives names and completion states only. AWS account administrators can still inspect the underlying table; this design prevents accidental spoilers rather than providing cryptographic separation from the account owner.

## Local setup

Requirements:

- Node.js 22 or newer
- npm
- AWS SAM CLI for local API execution and deployment

```bash
npm run install:all
npm run check
npm test
```

For frontend development, start the SAM API on port 3000 and Vite on port 5173:

```bash
sam build
sam local start-api --port 3000 --parameter-overrides BootstrapSecretHash=<sha256-hex>
npm --prefix web run dev
```

## Deploy

Authenticate the AWS CLI, then set a one-time setup phrase. The deploy script hashes the phrase before passing it to CloudFormation.

```bash
export SLS_BOOTSTRAP_SECRET='replace-with-a-long-private-phrase'
./scripts/deploy.sh
```

Open the resulting CloudFront URL, select **Set up the exchange**, and enter the original setup phrase. The application generates an organizer token and one-time participant links. Copy those links before leaving the setup screen; raw claim codes are never stored.

## Exchange flow

1. Organizer configures the title, date, budget, and six participant names.
2. Organizer privately sends each one-time claim link.
3. A participant claims their spot; the claim code is invalidated and a private token is stored in that browser. They can copy a recovery link whose token remains in the URL fragment and is never sent to CloudFront.
4. Everyone completes the four-step MTG profile.
5. The organizer dashboard shows only claimed/in-progress/ready status.
6. When everyone is ready, the organizer runs the one-time draw.
7. Each participant sees only the person they drew and that person’s profile.

## Privacy and operational notes

- Private tokens are stored only as SHA-256 hashes in DynamoDB.
- Claim links use the URL fragment, which is not sent to CloudFront or API Gateway.
- The draw uses a cryptographically secure shuffle and a single DynamoDB transaction.
- Lambda logs record method, path, and error class only—not request bodies, tokens, profiles, or assignments.
- DynamoDB TTL is set to seven days after the exchange date.
- The exchange can be removed by emptying the site bucket and deleting the SAM stack with `./scripts/destroy.sh`.

## Git workflow

- `feature`: active development and staging/mobile testing
- `main`: release-ready builds

Run `npm run check`, `npm test`, and `npm run build` before merging to `main`.
# secret-lair-santa
