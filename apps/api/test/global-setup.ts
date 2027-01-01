import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { PrismaClient } from '@operant-event/database';
import { PrismaPg } from '@prisma/adapter-pg';
import { seedSystemRoles } from '../src/common/permissions/seed-system-roles';
import { testDatabaseUrl } from './test-database';

/** Creates the test database if needed, applies the committed migrations and seeds the built-in roles. */
export default async function globalSetup(): Promise<void> {
  execFileSync(
    resolve(__dirname, '../node_modules/.bin/prisma'),
    ['migrate', 'deploy'],
    {
      cwd: resolve(__dirname, '..'),
      env: { ...process.env, DATABASE_URL: testDatabaseUrl() },
      stdio: 'pipe',
    },
  );

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: testDatabaseUrl() }),
  });
  try {
    await seedSystemRoles(prisma);
  } finally {
    await prisma.$disconnect();
  }
}
