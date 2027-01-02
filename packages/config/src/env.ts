import { z } from 'zod';

// The exact placeholder values shipped in .env.example.  A production deploy
// that accidentally copies .env.example verbatim would use these known-public
// strings to sign JWTs — a silent critical vulnerability.  We reject them
// explicitly when NODE_ENV is 'production'.
const EXAMPLE_JWT_ACCESS_SECRET = 'dev-access-secret-change-me-0123456789abcdef';
const EXAMPLE_JWT_REFRESH_SECRET = 'dev-refresh-secret-change-me-0123456789abcdef';

// The names of Cloudflare's own settings; R2 is used once all four are set.
const R2_KEYS = [
  'CLOUDFLARE_ACCOUNT_ID',
  'CLOUDFLARE_R2_ACCESS_KEY_ID',
  'CLOUDFLARE_R2_SECRET_ACCESS_KEY',
  'CLOUDFLARE_R2_BUCKET_NAME',
] as const;

/** `NAME=` in an .env file means "not set". */
const optionalText = z
  .string()
  .trim()
  .transform((value) => value || undefined)
  .optional();

const envSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'test', 'production'])
      .default('development'),
    DATABASE_URL: z.string().url(),
    /** Set by Vercel on everything that runs there. */
    VERCEL: z.string().optional(),
    // Vercel sends it along with the daily tasks, so that nobody else can start them.
    // The website also signs the visitor's address with it.
    CRON_SECRET: z.string().min(16).optional(),
    PORT: z.coerce.number().int().positive().default(3000),
    JWT_ACCESS_SECRET: z.string().min(32),
    JWT_REFRESH_SECRET: z.string().min(32),
    JWT_ACCESS_TTL_SECONDS: z.coerce.number().int().positive().default(900),
    JWT_REFRESH_TTL_DAYS: z.coerce.number().int().positive().default(30),
    BCRYPT_SALT_ROUNDS: z.coerce.number().int().min(4).max(15).default(12),
    // Optional: only needed by conferences configured for GATEWAY payment
    // mode. MANUAL-only deployments (or ones only using one provider) need
    // none or only half of these set.
    RAZORPAY_KEY_ID: z.string().optional(),
    RAZORPAY_KEY_SECRET: z.string().optional(),
    RAZORPAY_WEBHOOK_SECRET: z.string().optional(),
    STRIPE_SECRET_KEY: z.string().optional(),
    STRIPE_WEBHOOK_SECRET: z.string().optional(),
    // For development. On Vercel a file on the disk is gone a moment later.
    UPLOADS_DIR: z.string().default('./uploads'),
    // Shared by apps/api and apps/worker, which must use the same bucket.
    // Without these, files go to UPLOADS_DIR.
    CLOUDFLARE_ACCOUNT_ID: optionalText,
    CLOUDFLARE_R2_ACCESS_KEY_ID: optionalText,
    CLOUDFLARE_R2_SECRET_ACCESS_KEY: optionalText,
    CLOUDFLARE_R2_BUCKET_NAME: optionalText,
    // Optional: shared by apps/api (auth verification/reset emails, via
    // ResendAuthMailer) and apps/worker (queued notification emails). Absent
    // in either process, that process's mailer falls back to a console-log
    // stopgap instead of sending.
    RESEND_API_KEY: z.string().optional(),
    EMAIL_FROM_ADDRESS: z.string().optional(),
    // apps/api only: base URL used to build links in auth emails
    // (verify-email, password-reset/confirm) that point at apps/web.
    FRONTEND_URL: z.string().url().default('http://localhost:3000'),
  })
  .superRefine((data, ctx) => {
    // Half a configuration would quietly leave files on the local disk.
    const missing = R2_KEYS.filter((key) => !data[key]);
    if (missing.length < R2_KEYS.length) {
      for (const key of missing) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [key],
          message: 'Required when the other Cloudflare R2 settings are set.',
        });
      }
    }
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV !== 'production') return;

    // Without these the apps would start and quietly lose emails, send links
    // to localhost, or keep files where the other app does not find them.
    const required = {
      RESEND_API_KEY: data.RESEND_API_KEY,
      EMAIL_FROM_ADDRESS: data.EMAIL_FROM_ADDRESS,
      FRONTEND_URL: !/^https?:\/\/(localhost|127\.)/.test(data.FRONTEND_URL),
      CRON_SECRET: data.CRON_SECRET,
      UPLOADS_DIR:
        data.CLOUDFLARE_R2_BUCKET_NAME ||
        (!data.VERCEL && data.UPLOADS_DIR.startsWith('/')),
    };
    const reasons: Record<keyof typeof required, string> = {
      RESEND_API_KEY: 'Required in production to send emails.',
      EMAIL_FROM_ADDRESS: 'Required in production to send emails.',
      FRONTEND_URL:
        'Must be the public address of the website in production: it is used in emails.',
      CRON_SECRET: 'Required in production to run the daily tasks.',
      UPLOADS_DIR:
        'Set up Cloudflare R2 in production. Only a server with its own disk can use an absolute path here instead.',
    };
    for (const key of Object.keys(required) as (keyof typeof required)[]) {
      if (!required[key]) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [key],
          message: reasons[key],
        });
      }
    }

    // In production, JWT secrets must not be the example placeholder values,
    // must not look like dev/test values, and must be distinct from each other.
    const badSecretPatterns = [
      EXAMPLE_JWT_ACCESS_SECRET,
      EXAMPLE_JWT_REFRESH_SECRET,
      // catch anything that still has the dev-placeholder fingerprint
      /change-me/i,
      /^dev-/i,
    ];

    function isWeakSecret(value: string): boolean {
      return badSecretPatterns.some((p) =>
        typeof p === 'string' ? value === p : p.test(value),
      );
    }

    if (isWeakSecret(data.JWT_ACCESS_SECRET)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['JWT_ACCESS_SECRET'],
        message:
          'JWT_ACCESS_SECRET must not be a placeholder or example value in production. ' +
          'Generate one with: openssl rand -base64 48',
      });
    }

    if (isWeakSecret(data.JWT_REFRESH_SECRET)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['JWT_REFRESH_SECRET'],
        message:
          'JWT_REFRESH_SECRET must not be a placeholder or example value in production. ' +
          'Generate one with: openssl rand -base64 48',
      });
    }

    if (data.JWT_ACCESS_SECRET === data.JWT_REFRESH_SECRET) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['JWT_REFRESH_SECRET'],
        message:
          'JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be different secrets.',
      });
    }
  });

export type Env = z.infer<typeof envSchema>;

/**
 * Parses and validates process.env against the shared schema. Throws with a
 * readable, per-field message on the first call that sees bad/missing
 * config, instead of letting apps fail later with an opaque undefined.
 */
export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }
  return result.data;
}
