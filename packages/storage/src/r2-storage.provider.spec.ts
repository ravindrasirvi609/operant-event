import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkStorage } from './check-storage';
import { createStorageProvider } from './create-storage-provider';
import { LocalDiskStorageProvider } from './local-disk-storage.provider';
import { R2StorageProvider } from './r2-storage.provider';

/** Just enough of R2's S3 API to talk to over real HTTP. */
class FakeR2 {
  readonly objects = new Map<string, { body: Buffer; type?: string }>();
  readonly authorizations: (string | undefined)[] = [];
  endpoint = '';
  private readonly server: Server = createServer((request, response) => {
    const key = decodeURIComponent(request.url!.split('?')[0]);
    this.authorizations.push(request.headers.authorization);
    const chunks: Buffer[] = [];
    request.on('data', (chunk: Buffer) => chunks.push(chunk));
    request.on('end', () => {
      if (request.method === 'PUT') {
        this.objects.set(key, { body: Buffer.concat(chunks), type: request.headers['content-type'] });
        response.end();
        return;
      }
      if (request.method === 'DELETE') {
        this.objects.delete(key);
        response.statusCode = 204;
        response.end();
        return;
      }
      const object = this.objects.get(key);
      response.statusCode = object ? 200 : 404;
      response.end(object?.body ?? '<Error><Code>NoSuchKey</Code></Error>');
    });
  });

  async start() {
    await new Promise<void>((resolve) => this.server.listen(0, '127.0.0.1', resolve));
    this.endpoint = `http://127.0.0.1:${(this.server.address() as AddressInfo).port}`;
  }

  stop() {
    this.server.closeAllConnections();
    return new Promise((resolve) => this.server.close(resolve));
  }
}

const credentials = {
  accountId: 'account',
  accessKeyId: 'key-id',
  secretAccessKey: 'very-secret',
  bucket: 'conference-files',
};

describe('R2StorageProvider', () => {
  const r2 = new FakeR2();
  let provider: R2StorageProvider;

  beforeAll(async () => {
    await r2.start();
    provider = new R2StorageProvider({ ...credentials, endpoint: r2.endpoint });
  });
  afterAll(() => r2.stop());

  it('stores the exact bytes and type in the bucket, signed', async () => {
    const buffer = Buffer.from([0, 255, 13, 10, 1]);
    const result = await provider.upload({ key: 'org-1/abc-फोटो 1.png', buffer, mimeType: 'image/png' });

    expect(result).toEqual({ bucket: 'conference-files', storageKey: 'org-1/abc-फोटो 1.png' });
    const stored = r2.objects.get('/conference-files/org-1/abc-फोटो 1.png');
    expect(stored).toEqual({ body: buffer, type: 'image/png' });
    expect(r2.authorizations.at(-1)).toContain('key-id/');
    expect(await provider.download(result.storageKey)).toEqual(buffer);
  });

  it('deletes a file, and does not mind one that is gone', async () => {
    await provider.upload({ key: 'org-1/old.pdf', buffer: Buffer.from('a'), mimeType: 'application/pdf' });
    await provider.delete('org-1/old.pdf');
    await provider.delete('org-1/old.pdf');
    await expect(provider.download('org-1/old.pdf')).rejects.toThrow();
  });

  it('fails for a file that is not there', async () => {
    await expect(provider.download('org-1/missing')).rejects.toThrow();
  });

  it('gives a link that expires, forces a download and hides the secret', async () => {
    const url = new URL(await provider.getDownloadUrl('org-1/a.pdf'));
    expect(url.pathname).toBe('/conference-files/org-1/a.pdf');
    expect(url.searchParams.get('X-Amz-Expires')).toBe('300');
    expect(url.searchParams.get('X-Amz-Signature')).toBeTruthy();
    expect(url.searchParams.get('response-content-disposition')).toBe('attachment');
    expect(url.href).not.toContain('very-secret');
  });

  it("uses the account's own R2 address", async () => {
    const url = new URL(await new R2StorageProvider(credentials).getDownloadUrl('a'));
    expect(url.host).toBe('account.r2.cloudflarestorage.com');
  });

  it('passes the storage check', async () => {
    await expect(checkStorage(provider)).resolves.toBeUndefined();
  });
});

describe('createStorageProvider', () => {
  const uploadsDir = join(tmpdir(), 'unused');

  it('uses R2 once it is configured', () => {
    expect(
      createStorageProvider({
        UPLOADS_DIR: uploadsDir,
        CLOUDFLARE_ACCOUNT_ID: 'account',
        CLOUDFLARE_R2_ACCESS_KEY_ID: 'key-id',
        CLOUDFLARE_R2_SECRET_ACCESS_KEY: 'very-secret',
        CLOUDFLARE_R2_BUCKET_NAME: 'conference-files',
      }),
    ).toBeInstanceOf(R2StorageProvider);
  });

  it('uses the local disk without R2', () => {
    expect(createStorageProvider({ UPLOADS_DIR: uploadsDir })).toBeInstanceOf(LocalDiskStorageProvider);
  });
});
