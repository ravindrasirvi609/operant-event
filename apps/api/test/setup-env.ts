import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { testDatabaseUrl } from './test-database';

// Set before AppModule loads: dotenv never overrides variables that already exist.
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = testDatabaseUrl();
process.env.REDIS_URL =
  process.env.TEST_REDIS_URL ?? 'redis://localhost:6379/15';
process.env.JWT_ACCESS_SECRET = 'test-access-secret-0123456789abcdefghij';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-0123456789abcdefghi';
process.env.BCRYPT_SALT_ROUNDS = '4';
process.env.RESEND_API_KEY = ''; // never send real email from a test
// Never touch a real bucket from a test.
process.env.CLOUDFLARE_ACCOUNT_ID = '';
process.env.CLOUDFLARE_R2_ACCESS_KEY_ID = '';
process.env.CLOUDFLARE_R2_SECRET_ACCESS_KEY = '';
process.env.CLOUDFLARE_R2_BUCKET_NAME = '';
process.env.UPLOADS_DIR = join(tmpdir(), 'operant-event-test-uploads');
