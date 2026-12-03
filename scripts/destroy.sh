#!/usr/bin/env bash
set -euo pipefail

stack_name="${SLS_STACK_NAME:-secret-lair-santa}"
aws_region="${SLS_AWS_REGION:-us-east-1}"

sam_runtime="/c/Program Files/Amazon/AWSSAMCLI/runtime/python.exe"

if [[ -f "$sam_runtime" ]]; then
  sam_cli=("$sam_runtime" -m samcli)
elif command -v sam >/dev/null 2>&1; then
  sam_cli=(sam)
else
  echo "AWS SAM CLI is required or is not available on PATH." >&2
  exit 1
fi

site_bucket="$(aws cloudformation describe-stacks --stack-name "$stack_name" --region "$aws_region" --query "Stacks[0].Outputs[?OutputKey=='SiteBucketName'].OutputValue" --output text)"
aws s3 rm "s3://$site_bucket" --recursive --region "$aws_region"
"${sam_cli[@]}" delete --stack-name "$stack_name" --region "$aws_region" --no-prompts
