import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import type { StorageProvider, UploadInput, UploadResult } from './storage-provider.interface';

const DOWNLOAD_URL_TTL_SECONDS = 300;

export interface R2StorageOptions {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
  /** Only to talk to something other than the account's own R2 address. */
  endpoint?: string;
}

/**
 * Cloudflare R2, through its S3-compatible API.
 *
 * The bucket must stay private: it holds payment proofs, invoices and
 * abstracts, and it is the API that decides who may open which file.
 */
export class R2StorageProvider implements StorageProvider {
  private readonly client: S3Client;
  private readonly bucket: string;

  constructor({ accountId, accessKeyId, secretAccessKey, bucket, endpoint }: R2StorageOptions) {
    this.bucket = bucket;
    this.client = new S3Client({
      region: 'auto',
      endpoint: endpoint ?? `https://${accountId}.r2.cloudflarestorage.com`,
      forcePathStyle: true,
      credentials: { accessKeyId, secretAccessKey },
      // R2 does not support every checksum the SDK adds by default.
      requestChecksumCalculation: 'WHEN_REQUIRED',
      responseChecksumValidation: 'WHEN_REQUIRED',
    });
  }

  async upload({ key, buffer, mimeType }: UploadInput): Promise<UploadResult> {
    await this.client.send(
      new PutObjectCommand({ Bucket: this.bucket, Key: key, Body: buffer, ContentType: mimeType }),
    );
    return { bucket: this.bucket, storageKey: key };
  }

  getDownloadUrl(storageKey: string): Promise<string> {
    return getSignedUrl(
      this.client,
      new GetObjectCommand({
        Bucket: this.bucket,
        Key: storageKey,
        ResponseContentDisposition: 'attachment',
      }),
      { expiresIn: DOWNLOAD_URL_TTL_SECONDS },
    );
  }

  async download(storageKey: string): Promise<Buffer> {
    const { Body } = await this.client.send(new GetObjectCommand({ Bucket: this.bucket, Key: storageKey }));
    if (!Body) {
      throw new Error(`R2 returned no content for ${storageKey}.`);
    }
    return Buffer.from(await Body.transformToByteArray());
  }

  async delete(storageKey: string): Promise<void> {
    await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: storageKey }));
  }
}
