# Running on Vercel

One Vercel project, `operant-event`, holds everything. [vercel.json](../../vercel.json)
describes its parts:

| Part | What it is | Who can reach it |
| --- | --- | --- |
| `web` | The website (`apps/web`) | Everybody, on `/` |
| `api` | The API (`apps/api`) | Everybody, on `/api/v1`: the mobile app and the payment providers call it |
| `email-worker`, `csv-worker` | `apps/worker`, for emails, exports and imports | Only Vercel Queues |
| `daily-tasks` | Calls `/api/v1/daily-tasks` once a day, for reminders, overdue reviews and account deletion | Needs `CRON_SECRET` |

The database is PostgreSQL at Neon. Files are in a private Cloudflare R2 bucket.

Merging to `main` puts a new version live. Every other branch gets a preview.
Services, Queues and Schedules are in beta at Vercel.

## Environment variables

In the Vercel project, under Settings → Environment Variables. Mark the secret
ones as Sensitive.

| Name | Value |
| --- | --- |
| `DATABASE_URL`, `DATABASE_URL_UNPOOLED` | Set by the Neon integration. The second one is for migrations. |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` | Two different values from `openssl rand -base64 48` |
| `CRON_SECRET` | `openssl rand -hex 32`. Protects the daily tasks, and signs the visitor's address that the website passes to the API. |
| `FRONTEND_URL` | `https://event.opf.org.in`. Links in emails start with it. |
| `RESEND_API_KEY`, `EMAIL_FROM_ADDRESS` | From Resend. The domain of the address must be verified there. |
| `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_R2_ACCESS_KEY_ID`, `CLOUDFLARE_R2_SECRET_ACCESS_KEY`, `CLOUDFLARE_R2_BUCKET_NAME` | From Cloudflare. The token needs Object Read & Write on this bucket. Keep the bucket private. |
| `LEGAL_NAME`, `LEGAL_ADDRESS`, `LEGAL_EMAIL` | Who runs the website. Until all three are set, the privacy page and the terms say that they are a draft. |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | Only for events that take payments through Razorpay |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Only for events that take payments through Stripe |

Leave `COOKIE_DOMAIN` unset. `BACKEND_API_URL` is not needed: the website finds
the API of its own deployment. A changed value counts from the next deployment.

## The database

A deployment to production applies new migrations before it goes live
([build-on-vercel.sh](../../apps/api/scripts/build-on-vercel.sh)). A migration
must therefore also suit the version that is still running.

Previews leave the database alone, because they may share it. Once previews have
a database of their own (a Neon branch), set `PREVIEW_HAS_OWN_DATABASE=true` for
Preview, and they apply their migrations too.

Keep the functions near the database: `regions` in `vercel.json` is Singapore
(`sin1`).

### The first Super Admin

Once, from your own machine, with the production database's direct address:

```bash
DATABASE_URL="<direct address>" SUPER_ADMIN_EMAIL="<email>" SUPER_ADMIN_PASSWORD="<password>" \
  pnpm --filter api db:seed
```

The seed checks the other required settings too; `apps/api/.env` supplies them.

## Limits worth knowing

- Uploads can be 4 MB at most, because Vercel refuses requests over 4.5 MB.
- An export or import has 5 minutes. One that takes longer is marked as failed.
- An email that cannot be sent is tried six times over about 15 minutes.

## When something is wrong

- Logs: the project's Logs page, filtered by service.
- Emails or exports that do not arrive: Observability → Queues.
- Daily tasks: the Schedules page shows every run, and can start one.
- A bad version: Deployments → the last good one → Instant Rollback. This does
  not undo migrations.
