#!/usr/bin/env bash
# Deploy script for operant-event on EC2.
# Managed in git — do not edit the copy on the server directly.
# The CI/CD workflow (deploy.yml) copies this file to the server before running it.
#
# Prerequisites on the EC2 host:
#   - Repo already cloned once at /home/ubuntu/operant-event (this script only
#     fetches + resets an existing clone — it does not do the initial clone):
#       git clone git@github-personal:ravindrasirvi609/operant-event.git /home/ubuntu/operant-event
#   - NVM installed at $HOME/.nvm  (version from .nvmrc is used automatically)
#   - jq installed (for SSM JSON parsing: sudo apt-get install -y jq)
#   - AWS CLI installed and the instance IAM role grants ssm:GetParametersByPath
#     on arn:aws:ssm:*:*:parameter/operant-event/prod/*
#     See: infrastructure/aws/ssm-policy.json and docs/runbooks/secrets-management.md
#   - PM2 installed globally: npm install -g pm2
#   - Logs directory exists: mkdir -p /home/ubuntu/logs
#
# Usage: deploy-operant-event.sh [commit]   (default: the tip of main)
#   FORCE=1 also deploys a commit that is older than the running one.

set -euo pipefail

SSM_PATH="/operant-event/prod"
# The last commit that passed the health checks: where a rollback goes.
HEALTHY_SHA_FILE="$HOME/.operant-event-healthy-sha"
SECRETS_TMP=""
trap 'rm -f "$SECRETS_TMP"' EXIT

# All production secrets live at /operant-event/prod/<VAR_NAME> in SSM. They
# are exported into this shell and inherited by the PM2 processes via
# --update-env. No .env file on disk is needed or sourced.
#
# Troubleshooting: run `aws ssm get-parameters-by-path --path /operant-event/prod/
#   --with-decryption` manually to verify the instance role has access.
load_secrets() {
  echo "Fetching production secrets from AWS SSM..."
  SECRETS_TMP=$(mktemp)
  chmod 600 "$SECRETS_TMP"
  # jq @sh applies POSIX shell single-quote escaping so values with special
  # characters (URLs, passwords) are exported safely.
  aws ssm get-parameters-by-path \
    --path "${SSM_PATH}/" \
    --with-decryption \
    --recursive \
    --query "Parameters[*].{Name:Name,Value:Value}" \
    --output json \
  | jq -r --arg prefix "${SSM_PATH}/" \
    '.[] | @sh "export \(.Name | ltrimstr($prefix))=\(.Value)"' \
  > "$SECRETS_TMP"
  # shellcheck source=/dev/null
  source "$SECRETS_TMP"
  rm -f "$SECRETS_TMP"
  if [ -z "${DATABASE_URL:-}" ]; then
    echo "ERROR: no DATABASE_URL found under ${SSM_PATH}/ in SSM." >&2
    exit 1
  fi
}

install_and_build() {
  echo "Installing dependencies..."
  pnpm install --frozen-lockfile
  echo "Building..."
  pnpm --filter @operant-event/config build
  pnpm --filter @operant-event/database build
  pnpm --filter @operant-event/storage build
  pnpm --filter api build
  pnpm --filter worker build
  # NEXT_PUBLIC_* and other build-time variables come from SSM as well.
  pnpm --filter web build
}

# startOrReload starts processes that don't exist yet (safe on a fresh host)
# and reloads the running ones with this shell's variables (--update-env).
restart_services() {
  echo "Restarting services..."
  mkdir -p /home/ubuntu/logs
  pm2 startOrReload ecosystem.config.cjs --env production --update-env
  pm2 save
}

# Up to a minute for the API and the website to answer. The ports are the ones
# in ecosystem.config.cjs.
is_healthy() {
  local attempt
  for attempt in $(seq 1 12); do
    if curl --silent --fail --max-time 3 http://localhost:3001/api/v1/health > /dev/null 2>&1 \
      && curl --silent --fail --max-time 3 http://localhost:3000/login > /dev/null 2>&1; then
      echo "✓ API and website answer (attempt ${attempt}/12)"
      return 0
    fi
    echo "  Not ready yet (attempt ${attempt}/12), retrying in 5s..."
    sleep 5
  done
  return 1
}

# ── Repository ──────────────────────────────────────────────────────────────
# Pull the latest code FIRST. .nvmrc, like everything else the rest of this
# script depends on, only exists on disk once this has run — reading it any
# earlier (as a previous version of this script did) fails on a fresh clone
# or whenever the on-disk checkout predates the commit that added .nvmrc.
if [ ! -d /home/ubuntu/operant-event/.git ]; then
  echo "ERROR: /home/ubuntu/operant-event is not a git checkout. Clone the repo there once before running this script (see prerequisites above)." >&2
  exit 1
fi
cd /home/ubuntu/operant-event

echo "Pulling latest code..."
git fetch origin main

# An earlier deploy may have failed halfway, so what is checked out is not
# necessarily what worked last.
PREV_SHA=$(cat "$HEALTHY_SHA_FILE" 2>/dev/null || git rev-parse HEAD)
NEW_SHA=$(git rev-parse --verify "${1:-origin/main}^{commit}")
echo "Rollback target: $PREV_SHA"

# CI runs can finish out of order.
if [ "$NEW_SHA" != "$PREV_SHA" ] && [ "${FORCE:-}" != "1" ] \
  && git merge-base --is-ancestor "$NEW_SHA" "$PREV_SHA"; then
  echo "$NEW_SHA is older than the running $PREV_SHA. Nothing to deploy."
  exit 0
fi

git reset --hard "$NEW_SHA"
echo "Deploying SHA: $NEW_SHA"

# ── Node version ────────────────────────────────────────────────────────────
export NVM_DIR="$HOME/.nvm"

# nvm.sh itself is not written to tolerate Bash strict mode (`set -u`) — a
# known upstream incompatibility (nvm-sh/nvm#1183 and similar). Since it's
# sourced into this same shell, `nounset` would otherwise still be active
# when nvm's internal code runs and can crash with "VERSION: unbound
# variable" on some code paths. Relax it for just this block.
set +u
if [ -s "$NVM_DIR/nvm.sh" ]; then
  # shellcheck source=/dev/null
  source "$NVM_DIR/nvm.sh"
fi

# Use the version declared in .nvmrc — single source of truth shared with CI.
# Fail with a clear message rather than silently passing an empty string to
# `nvm use` (which is what triggered the unbound-variable crash above).
if [ ! -s .nvmrc ]; then
  echo "ERROR: .nvmrc not found in $(pwd) after pulling origin/main. Cannot determine Node version." >&2
  exit 1
fi
nvm use "$(cat .nvmrc)"
set -u

echo "Node version:"; node -v
echo "npm version:";  npm -v

# ── Package manager ──────────────────────────────────────────────────────────
echo "Setting up package manager..."
if ! command -v corepack >/dev/null 2>&1; then
  npm install --global --prefix "$HOME/.local" corepack@0.31.0
  export PATH="$HOME/.local/bin:$PATH"
fi
corepack enable
corepack prepare pnpm@11.23.0 --activate

# ── Build, then migrate ──────────────────────────────────────────────────────
# Everything that can fail without touching the database or the running
# processes comes first.
load_secrets
install_and_build

echo "Checking the production settings..."
NODE_ENV=production node -e "require('./packages/config').loadEnv()"

echo "Running database migrations..."
pnpm --filter api exec prisma migrate deploy

# Permissions and built-in roles belong to the code, so they follow it.
echo "Updating permissions and built-in roles..."
pnpm --filter api run db:seed

# ── Services, health check, rollback ─────────────────────────────────────────
restart_services

if ! is_healthy; then
  echo "✗ Health check failed — rolling back to $PREV_SHA"
  # Migrations stay applied: they only add to what the older code knows.
  git reset --hard "$PREV_SHA"
  load_secrets
  install_and_build
  restart_services
  if is_healthy; then
    echo "Rollback complete. The box is running $PREV_SHA."
  else
    echo "The rollback to $PREV_SHA is not healthy either. See 'pm2 logs'." >&2
  fi
  echo "Investigate the failure before re-deploying."
  exit 1
fi

echo "$NEW_SHA" > "$HEALTHY_SHA_FILE"
pm2 status

echo "Deployment completed successfully. Running: $NEW_SHA"
