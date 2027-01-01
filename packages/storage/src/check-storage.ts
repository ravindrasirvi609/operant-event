import type { StorageProvider } from './storage-provider.interface';

/** Always the same key, so that checks don't pile up files. */
const CHECK_KEY = '_check/connection.txt';

/** Writes a small file and reads it back; throws when either fails. */
export async function checkStorage(storage: StorageProvider): Promise<void> {
  const written = Buffer.from(new Date().toISOString());
  await storage.upload({ key: CHECK_KEY, buffer: written, mimeType: 'text/plain' });
  const read = await storage.download(CHECK_KEY);
  if (!read.equals(written)) {
    throw new Error('The storage returned something else than what was written.');
  }
}
