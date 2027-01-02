# Operant Event

Multi-tenant Conference & Event Management SaaS — abstract submission, peer
review, registration, payments, program/session management, certificates and
check-in for multiple organizations/conferences on one platform. The full
product and database design notes are in [docs/](docs/).

## Stack

- **Web** — Next.js, Tailwind, shadcn/ui (`apps/web`)
- **Mobile** — Expo, React Native (`apps/mobile`), see [its README](apps/mobile/README.md)
- **API** — NestJS, Prisma (`apps/api`)
- **Worker** — emails, exports and imports (`apps/worker`), on Vercel Queues
- **Database** — PostgreSQL
- **Files** — Cloudflare R2
- **Hosting** — Vercel, see [the runbook](docs/runbooks/vercel.md)

## Layout

```
apps/
  web/      Next.js frontend
  mobile/   Expo app for iOS and Android
  api/      NestJS API + Prisma schema
  worker/   Does queued jobs on Vercel
packages/   Code they share: settings, database, files, jobs
infrastructure/
  docker/   docker-compose for local Postgres
docs/       architecture and database design notes
```

## Getting started

This repo pins its package manager via `packageManager`/`devEngines` in
`package.json`. If pnpm isn't installed globally, prefix commands with
`corepack`, e.g. `corepack pnpm install`.

### Run locally

1. Install dependencies:

   ```bash
   pnpm install
   ```

2. Create the API environment file:

   ```bash
   cp apps/api/.env.example apps/api/.env
   ```

3. Start PostgreSQL:

   ```bash
   docker compose -f infrastructure/docker/docker-compose.yml up -d
   ```

4. Start the frontend and backend together. Without Vercel, the API does the
   queued jobs itself:

   ```bash
   pnpm dev
   ```

They use these URLs:

- Frontend: http://localhost:3000
- API: http://localhost:3001/api/v1
- Swagger API docs: http://localhost:3001/api/v1/docs

Stop the development processes with `Ctrl+C`. Stop the database with:

```bash
docker compose -f infrastructure/docker/docker-compose.yml down
```

Prisma commands run from `apps/api`, e.g. `pnpm --filter api exec prisma migrate dev`.
