import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { testDatabaseUrl } from './test-database';

/** Creates the test database if needed and applies the committed migrations. */
export default function globalSetup(): void {
  execFileSync(
    resolve(__dirname, '../node_modules/.bin/prisma'),
    ['migrate', 'deploy'],
    {
      cwd: resolve(__dirname, '..'),
      env: { ...process.env, DATABASE_URL: testDatabaseUrl() },
      stdio: 'pipe',
    },
  );
}
