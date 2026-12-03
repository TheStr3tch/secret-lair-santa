#!/usr/bin/env bash
set -euo pipefail

project_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
stack_name="${SLS_STACK_NAME:-secret-lair-santa}"
aws_region="${SLS_AWS_REGION:-us-east-2}"

if [[ -z "${SLS_BOOTSTRAP_SECRET:-}" ]]; then
  echo "Set SLS_BOOTSTRAP_SECRET to a strong one-time setup phrase." >&2
  exit 1
fi

for required_command in npm sam aws openssl; do
  command -v "$required_command" >/dev/null || { echo "$required_command is required." >&2; exit 1; }
done

bootstrap_hash="$(printf '%s' "$SLS_BOOTSTRAP_SECRET" | openssl dgst -sha256 -r | awk '{print $1}')"

cd "$project_dir"
npm run build
sam build
sam deploy \
  --stack-name "$stack_name" \
  --region "$aws_region" \
  --resolve-s3 \
  --capabilities CAPABILITY_IAM \
  --no-confirm-changeset \
  --no-fail-on-empty-changeset \
  --parameter-overrides "BootstrapSecretHash=$bootstrap_hash"

site_bucket="$(aws cloudformation describe-stacks --stack-name "$stack_name" --region "$aws_region" --query "Stacks[0].Outputs[?OutputKey=='SiteBucketName'].OutputValue" --output text)"
distribution_id="$(aws cloudformation describe-stacks --stack-name "$stack_name" --region "$aws_region" --query "Stacks[0].Outputs[?OutputKey=='DistributionId'].OutputValue" --output text)"
site_url="$(aws cloudformation describe-stacks --stack-name "$stack_name" --region "$aws_region" --query "Stacks[0].Outputs[?OutputKey=='SiteUrl'].OutputValue" --output text)"

aws s3 sync "$project_dir/web/dist" "s3://$site_bucket" --delete --region "$aws_region"
aws cloudfront create-invalidation --distribution-id "$distribution_id" --paths '/*' >/dev/null

echo "Deployed: $site_url"
