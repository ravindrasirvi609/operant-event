# Secrets Management Runbook

Production secrets for operant-event live in **AWS SSM Parameter Store** under
the path `/operant-event/prod/<VAR_NAME>`. They are fetched by the deploy
script at deploy time and injected into the running processes via PM2's
`--update-env`.

No `.env` file is read on production. `.env` files are only for local
development.

---

## One-time AWS setup

### 1. Create an IAM policy for the EC2 instance

The policy document is at `infrastructure/aws/ssm-policy.json`. Create it:

```bash
aws iam create-policy \
  --policy-name operant-event-ssm-read \
  --policy-document file://infrastructure/aws/ssm-policy.json
```

Note the returned `PolicyArn`.

### 2. Attach the policy to the EC2 instance role

Find the instance profile attached to your EC2 box:

```bash
aws ec2 describe-instances \
  --filters "Name=tag:Name,Values=operant-event-prod" \
  --query "Reservations[*].Instances[*].IamInstanceProfile.Arn"
```

Attach the policy (replace `<ROLE_NAME>` with the role inside the instance
profile):

```bash
aws iam attach-role-policy \
  --role-name <ROLE_NAME> \
  --policy-arn arn:aws:iam::<ACCOUNT_ID>:policy/operant-event-ssm-read
```

### 3. Store the secrets

Run these commands **once** with your actual production values. All parameters
are stored as `SecureString` (encrypted at rest with the default `aws/ssm`
KMS key — the instance role above can decrypt them automatically).

```bash
REGION="ap-south-1"   # change to your region
PREFIX="/operant-event/prod"

# ── Required ─────────────────────────────────────────────────────────────
aws ssm put-parameter --region "$REGION" --type SecureString \
  --name "${PREFIX}/DATABASE_URL" \
  --value "postgresql://user:password@host:5432/operant_event?schema=public"

aws ssm put-parameter --region "$REGION" --type SecureString \
  --name "${PREFIX}/REDIS_URL" \
  --value "redis://:password@host:6379"

# Generate with: openssl rand -base64 48
aws ssm put-parameter --region "$REGION" --type SecureString \
  --name "${PREFIX}/JWT_ACCESS_SECRET" \
  --value "<64-char random string>"

aws ssm put-parameter --region "$REGION" --type SecureString \
  --name "${PREFIX}/JWT_REFRESH_SECRET" \
  --value "<64-char random string — DIFFERENT from JWT_ACCESS_SECRET>"

# The public address of the website, used for the links in emails.
aws ssm put-parameter --region "$REGION" --type SecureString \
  --name "${PREFIX}/FRONTEND_URL" \
  --value "https://your-domain.com"

# File storage: this folder (an absolute path), or Cloudflare R2 below.
aws ssm put-parameter --region "$REGION" --type SecureString \
  --name "${PREFIX}/UPLOADS_DIR" \
  --value "/home/ubuntu/operant-event-uploads"

# Cloudflare R2 (file storage) — all four or none. Without them files go to
# UPLOADS_DIR. Keep the bucket private; the API checks who may open a file.
aws ssm put-parameter --region "$REGION" --type SecureString \
  --name "${PREFIX}/CLOUDFLARE_ACCOUNT_ID" \
  --value "<account id>"
aws ssm put-parameter --region "$REGION" --type SecureString \
  --name "${PREFIX}/CLOUDFLARE_R2_ACCESS_KEY_ID" \
  --value "<access key id>"
aws ssm put-parameter --region "$REGION" --type SecureString \
  --name "${PREFIX}/CLOUDFLARE_R2_SECRET_ACCESS_KEY" \
  --value "<secret access key>"
aws ssm put-parameter --region "$REGION" --type SecureString \
  --name "${PREFIX}/CLOUDFLARE_R2_BUCKET_NAME" \
  --value "<bucket>"
# After the first deploy with R2, copy the files uploaded before it:
#   pnpm --filter api storage:copy-to-r2

# Resend (email delivery) — required: accounts are confirmed by email
aws ssm put-parameter --region "$REGION" --type SecureString \
  --name "${PREFIX}/RESEND_API_KEY" \
  --value "re_live_..."

aws ssm put-parameter --region "$REGION" --type SecureString \
  --name "${PREFIX}/EMAIL_FROM_ADDRESS" \
  --value "noreply@your-domain.com"

# Razorpay — only needed if any conference uses GATEWAY payment mode
aws ssm put-parameter --region "$REGION" --type SecureString \
  --name "${PREFIX}/RAZORPAY_KEY_ID" \
  --value "rzp_live_..."
aws ssm put-parameter --region "$REGION" --type SecureString \
  --name "${PREFIX}/RAZORPAY_KEY_SECRET" \
  --value "<secret>"
aws ssm put-parameter --region "$REGION" --type SecureString \
  --name "${PREFIX}/RAZORPAY_WEBHOOK_SECRET" \
  --value "<secret>"

# Stripe — only needed if any conference uses Stripe payment mode
aws ssm put-parameter --region "$REGION" --type SecureString \
  --name "${PREFIX}/STRIPE_SECRET_KEY" \
  --value "sk_live_..."
aws ssm put-parameter --region "$REGION" --type SecureString \
  --name "${PREFIX}/STRIPE_WEBHOOK_SECRET" \
  --value "whsec_..."

# Who runs the website, shown on the privacy page and in the terms. Until all
# three are set, those pages say that they are a draft.
aws ssm put-parameter --region "$REGION" --type SecureString \
  --name "${PREFIX}/LEGAL_NAME" \
  --value "<company name>"
aws ssm put-parameter --region "$REGION" --type SecureString \
  --name "${PREFIX}/LEGAL_ADDRESS" \
  --value "<postal address>"
aws ssm put-parameter --region "$REGION" --type SecureString \
  --name "${PREFIX}/LEGAL_EMAIL" \
  --value "<public contact address>"

# Web process. Required, and the local address: the API limits sign-in
# attempts per visitor, and only trusts the website on this machine to say
# who is visiting.
aws ssm put-parameter --region "$REGION" --type SecureString \
  --name "${PREFIX}/BACKEND_API_URL" \
  --value "http://127.0.0.1:3001/api/v1"
```

The deploy script stops before it touches the database when a required value
is missing. Leave `COOKIE_DOMAIN` unset: the website and its sign-in cookies
live on one address, and only that address should receive them.

### 4. Remove the old hand-placed `.env` file from the server

Once you have verified secrets are in SSM and the first SSM-based deploy
succeeds, delete the old file:

```bash
ssh ubuntu@<EC2_HOST> "rm -f /home/ubuntu/operant-event/apps/api/.env \
  /home/ubuntu/operant-event/apps/worker/.env"
```

---

## Rotating a secret

```bash
aws ssm put-parameter --region "$REGION" --type SecureString \
  --name "/operant-event/prod/JWT_ACCESS_SECRET" \
  --value "<new secret>" \
  --overwrite
```

Then trigger a deploy (or `pm2 reload ecosystem.config.cjs --update-env` on
the box after manually sourcing the new value) so the running processes pick
up the change.

---

## Verifying access from the EC2 instance

SSH onto the box and run:

```bash
aws ssm get-parameters-by-path \
  --path "/operant-event/prod/" \
  --with-decryption \
  --query "Parameters[*].Name"
```

You should see the list of parameter names without error. If you get an
`AccessDeniedException`, the IAM instance role is not yet attached correctly
(re-check step 2 above).

---

## Dependencies on the EC2 host

The deploy script requires `jq` to parse SSM JSON output. Install it once:

```bash
sudo apt-get update && sudo apt-get install -y jq
```
