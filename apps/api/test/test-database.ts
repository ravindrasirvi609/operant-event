import { userInfo } from 'node:os';

/**
 * The isolation tests write freely, so they only ever run against a database
 * whose name ends in `_test` — never the one in apps/api/.env.
 */
export function testDatabaseUrl(): string {
  const url =
    process.env.TEST_DATABASE_URL ??
    `postgresql://${userInfo().username}@localhost:5432/operant_event_test?schema=public`;
  const databaseName = new URL(url).pathname.slice(1);
  if (!databaseName.endsWith('_test')) {
    throw new Error(
      `Refusing to run integration tests against "${databaseName}": the database name must end in "_test".`,
    );
  }
  return url;
}
