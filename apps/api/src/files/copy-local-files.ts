import type { Prisma, PrismaClient } from '@operant-event/database';
import type { StorageProvider } from '@operant-event/storage';

/** What LocalDiskStorageProvider records as a file's bucket. */
const LOCAL_BUCKET = 'local';

/**
 * Copies every file still on the local disk to `target`. Safe to run again:
 * a copied file is marked as such, and nothing is deleted from the disk.
 */
export async function copyLocalFiles(
  prisma: Pick<PrismaClient, 'file'>,
  source: StorageProvider,
  target: StorageProvider,
  only: Prisma.FileWhereInput = {},
): Promise<{ copied: number; failed: string[] }> {
  const files = await prisma.file.findMany({
    where: { ...only, bucket: LOCAL_BUCKET },
    select: { id: true, storageKey: true, mimeType: true },
  });
  const failed: string[] = [];
  for (const { id, storageKey, mimeType } of files) {
    try {
      const { bucket } = await target.upload({
        key: storageKey,
        buffer: await source.download(storageKey),
        mimeType,
      });
      await prisma.file.update({ where: { id }, data: { bucket } });
    } catch (error) {
      console.error(`File ${id} was not copied:`, error);
      failed.push(id);
    }
  }
  return { copied: files.length - failed.length, failed };
}
