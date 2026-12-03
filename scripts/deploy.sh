#!/usr/bin/env bash
set -euo pipefail

project_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
stack_name="${SLS_STACK_NAME:-secret-lair-santa}"
aws_region="${SLS_AWS_REGION:-us-east-1}"

if [[ -z "${SLS_BOOTSTRAP_SECRET:-}" ]]; then
  echo "Set SLS_BOOTSTRAP_SECRET to a strong one-time setup phrase." >&2
  exit 1
fi

for required_command in npm aws openssl; do
  if ! command -v "$required_command" >/dev/null 2>&1; then
    echo "$required_command is required." >&2
    exit 1
  fi
done

sam_runtime="/c/Program Files/Amazon/AWSSAMCLI/runtime/python.exe"

if [[ -f "$sam_runtime" ]]; then
  sam_cli=("$sam_runtime" -m samcli)
elif command -v sam >/dev/null 2>&1; then
  sam_cli=(sam)
else
  echo "AWS SAM CLI is required or is not available on PATH." >&2
  exit 1
fi

export AWS_REGION="$aws_region"
export AWS_DEFAULT_REGION="$aws_region"

echo "Verifying AWS authentication..."
aws sts get-caller-identity --no-cli-pager

bootstrap_hash="$(printf '%s' "$SLS_BOOTSTRAP_SECRET" | openssl dgst -sha256 -r | awk '{print $1}')"

cd "$project_dir"

export PATH="$project_dir/api/node_modules/.bin:$PATH"

if ! esbuild --version >/dev/null 2>&1; then
  echo "esbuild is unavailable. Run npm run install:all first." >&2
  exit 1
fi

echo "Building frontend and API..."
npm run build

echo "Building the SAM application..."
"${sam_cli[@]}" build

echo "Deploying stack '$stack_name' to '$aws_region'..."
"${sam_cli[@]}" deploy \
  --stack-name "$stack_name" \
  --region "$aws_region" \
  --resolve-s3 \
  --capabilities CAPABILITY_IAM \
  --no-confirm-changeset \
  --no-fail-on-empty-changeset \
  --parameter-overrides "BootstrapSecretHash=$bootstrap_hash"

echo "Reading stack outputs..."
site_bucket="$(aws cloudformation describe-stacks --stack-name "$stack_name" --region "$aws_region" --query "Stacks[0].Outputs[?OutputKey=='SiteBucketName'].OutputValue" --output text --no-cli-pager)"
distribution_id="$(aws cloudformation describe-stacks --stack-name "$stack_name" --region "$aws_region" --query "Stacks[0].Outputs[?OutputKey=='DistributionId'].OutputValue" --output text --no-cli-pager)"
site_url="$(aws cloudformation describe-stacks --stack-name "$stack_name" --region "$aws_region" --query "Stacks[0].Outputs[?OutputKey=='SiteUrl'].OutputValue" --output text --no-cli-pager)"

echo "Uploading the website..."
aws s3 sync "$project_dir/web/dist" "s3://$site_bucket" --delete --region "$aws_region"

echo "Invalidating the CloudFront cache..."
aws cloudfront create-invalidation --distribution-id "$distribution_id" --paths '/*' --no-cli-pager >/dev/null

echo
echo "Deployed: $site_url"
