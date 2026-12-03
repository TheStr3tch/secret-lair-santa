#!/usr/bin/env bash
set -euo pipefail

stack_name="${SLS_STACK_NAME:-secret-lair-santa}"
aws_region="${SLS_AWS_REGION:-us-east-2}"

site_bucket="$(aws cloudformation describe-stacks --stack-name "$stack_name" --region "$aws_region" --query "Stacks[0].Outputs[?OutputKey=='SiteBucketName'].OutputValue" --output text)"
aws s3 rm "s3://$site_bucket" --recursive --region "$aws_region"
sam delete --stack-name "$stack_name" --region "$aws_region" --no-prompts
