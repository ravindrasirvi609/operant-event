#!/bin/sh
# Builds the API, and brings the database up to date.
set -eu

pnpm --filter 'api...' build

# A preview usually shares its database with others, so a branch that is not
# merged yet must not change it. Set PREVIEW_HAS_OWN_DATABASE=true for Preview
# once it has one.
if [ "${VERCEL_ENV:-}" = production ] || [ "${PREVIEW_HAS_OWN_DATABASE:-}" = true ]; then
  # Migrations need a direct connection; Neon offers it under this name.
  DATABASE_URL="${DATABASE_URL_UNPOOLED:-$DATABASE_URL}"
  export DATABASE_URL
  pnpm run migrate:deploy
  pnpm run db:seed
fi
