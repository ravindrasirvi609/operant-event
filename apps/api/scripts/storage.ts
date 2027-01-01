import 'dotenv/config';
import { loadEnv } from '@operant-event/config';
import { PrismaClient } from '@operant-event/database';
import {
  checkStorage,
  createStorageProvider,
  describeStorage,
  LocalDiskStorageProvider,
  R2StorageProvider,
} from '@operant-event/storage';
import { PrismaPg } from '@prisma/adapter-pg';
import { copyLocalFiles } from '../src/files/copy-local-files';

/** `storage:check`, and `storage:copy-to-r2` for files uploaded before R2. */
async function main(command: string | undefined): Promise<void> {
  const env = loadEnv();
  const storage = createStorageProvider(env);
  console.log(`Files: ${describeStorage(env)}.`);
  await checkStorage(storage);
  console.log('Writing and reading a test file works.');
  if (command !== 'copy-to-r2') {
    return;
  }

  if (!(storage instanceof R2StorageProvider)) {
    throw new Error('Set the CLOUDFLARE_* settings first.');
  }
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: env.DATABASE_URL }),
  });
  try {
    const { copied, failed } = await copyLocalFiles(
      prisma,
      new LocalDiskStorageProvider(env.UPLOADS_DIR),
      storage,
    );
    console.log(`Copied ${copied} file(s), ${failed.length} failed.`);
    process.exitCode = failed.length > 0 ? 1 : 0;
  } finally {
    await prisma.$disconnect();
  }
}

main(process.argv[2]).catch((error: unknown) => {
  console.error(
    error instanceof Error ? `${error.name}: ${error.message}` : error,
  );
  process.exitCode = 1;
});
