# Secret Lair Santa

A private, mobile-first Magic-themed gift exchange for groups of 3–50 people. Participants complete a structured profile, the organizer sees only readiness status, and each private participant link reveals only the assigned recipient after the draw.

The organizer chooses an in-person, hybrid, or mail-only exchange. Hybrid and mail-only exchanges require every participant to provide a delivery address so the surprise is preserved even when only some gifts need shipping.

## Architecture

- React, TypeScript, and Vite frontend
- Private S3 origin behind CloudFront
- API Gateway HTTP API and a TypeScript Lambda
- DynamoDB single-table storage with TTL
- AWS SAM infrastructure in `us-east-1`

The application deliberately has no endpoint that lists every profile, address, or assignment. The organizer dashboard receives names and completion states only. A participant receives only their assigned recipient's profile and delivery address after the draw. AWS account administrators can still inspect the underlying table; this design prevents accidental spoilers rather than providing cryptographic separation from the account owner.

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

For a faster UI-only loop, run the stateful in-memory mock API and Vite in separate terminals:

```bash
node scripts/mock-api.mjs
npm --prefix web run dev
```

## Deploy

Authenticate the AWS CLI, then set a one-time setup phrase. The deploy script hashes the phrase before passing it to CloudFormation.

```bash
export AWS_PROFILE="secret-lair-santa"
export SLS_STACK_NAME="secret-lair-santa-dev"
export SLS_AWS_REGION="us-east-1"
read -rsp "Enter the setup phrase: " SLS_BOOTSTRAP_SECRET
echo
export SLS_BOOTSTRAP_SECRET
bash scripts/deploy.sh
```

Open the resulting CloudFront URL, select **Set up the exchange**, and enter the original setup phrase. The application generates an organizer token and private participant links. Copy those links before leaving the setup screen; only token hashes are stored.

## Exchange flow

1. Organizer configures the title, date, budget, exchange format, and 3–50 participant names.
2. Organizer privately sends each reusable participant link.
3. A participant opens their link and the private token is stored in that browser. The same link can be reopened on another device, and its token remains in the URL fragment so it is never sent to CloudFront.
4. Everyone completes the MTG profile. Hybrid and mail-only exchanges also require a delivery address.
5. The organizer dashboard shows only claimed/in-progress/ready status.
6. When everyone is ready, the organizer runs the one-time draw.
7. Each participant sees only the person they drew and that person’s profile.

If a participant loses or accidentally shares their link, the organizer can reset it from the dashboard. Resetting preserves the participant's profile while immediately invalidating their previous access link.

## Privacy and operational notes

- Private tokens are stored only as SHA-256 hashes in DynamoDB.
- Claim links use the URL fragment, which is not sent to CloudFront or API Gateway.
- The draw uses a cryptographically secure shuffle and a single DynamoDB transaction.
- Lambda logs record method, path, and error class only—not request bodies, tokens, profiles, or assignments.
- DynamoDB TTL is set to seven days after the exchange date.
- The exchange can be removed by emptying the site bucket and deleting the SAM stack with `./scripts/destroy.sh`.
- The repository is intended for self-hosting. The deployer controls their own AWS account and participant data.

## Planned reveal-card support

Custom Magic-style participant cards are planned as an organizer-managed reveal enhancement. Card images need private delivery controls and should not be placed in the public website bundle. The current data model and recipient-only reveal flow provide the foundation for that feature.

## Git workflow

- `feature`: active development and staging/mobile testing
- `main`: release-ready builds

Run `npm run check`, `npm test`, and `npm run build` before merging to `main`.
