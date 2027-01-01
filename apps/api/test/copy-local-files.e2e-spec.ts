import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  LocalDiskStorageProvider,
  type StorageProvider,
  type UploadInput,
} from '@operant-event/storage';
import { copyLocalFiles } from '../src/files/copy-local-files';
import { TestPlatform } from './tenant-fixtures';

describe('Copying files from the local disk to R2 (e2e)', () => {
  let platform: TestPlatform;
  let folder: string;
  beforeAll(async () => {
    platform = await TestPlatform.start();
    folder = await mkdtemp(join(tmpdir(), 'operant-copy-test-'));
  });
  afterAll(async () => {
    await platform.stop();
    await rm(folder, { recursive: true });
  });

  it('copies each local file once and reports the ones that are gone', async () => {
    const { userId } = await platform.createUser('uploader');
    const local = new LocalDiskStorageProvider(folder);
    const addFile = (storageKey: string) =>
      platform.prisma.file.create({
        data: {
          fileName: 'a.pdf',
          storageKey,
          mimeType: 'application/pdf',
          size: 5,
          bucket: 'local',
          uploadedBy: userId,
        },
      });
    const key = `copy/${randomUUID()}.pdf`;
    await local.upload({
      key,
      buffer: Buffer.from('bytes'),
      mimeType: 'application/pdf',
    });
    const present = await addFile(key);
    const gone = await addFile(`copy/${randomUUID()}.pdf`);
    const uploads: UploadInput[] = [];
    const r2 = {
      upload: (input: UploadInput) => {
        uploads.push(input);
        return Promise.resolve({ bucket: 'r2', storageKey: input.key });
      },
    } as StorageProvider;
    const copy = () =>
      copyLocalFiles(platform.prisma, local, r2, { uploadedBy: userId });

    expect(await copy()).toEqual({ copied: 1, failed: [gone.id] });
    expect(uploads).toEqual([
      {
        key,
        buffer: Buffer.from('bytes'),
        mimeType: 'application/pdf',
      },
    ]);
    const bucketOf = async (id: string) =>
      (await platform.prisma.file.findUniqueOrThrow({ where: { id } })).bucket;
    expect(await bucketOf(present.id)).toBe('r2');
    expect(await bucketOf(gone.id)).toBe('local');

    expect(await copy()).toEqual({ copied: 0, failed: [gone.id] });
    expect(uploads).toHaveLength(1);
  });
});
