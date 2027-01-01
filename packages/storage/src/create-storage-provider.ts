import { LocalDiskStorageProvider } from './local-disk-storage.provider';
import { R2StorageProvider } from './r2-storage.provider';
import type { StorageProvider } from './storage-provider.interface';

/** The part of `Env` that decides where files go. */
export interface StorageSettings {
  UPLOADS_DIR: string;
  CLOUDFLARE_ACCOUNT_ID?: string;
  CLOUDFLARE_R2_ACCESS_KEY_ID?: string;
  CLOUDFLARE_R2_SECRET_ACCESS_KEY?: string;
  CLOUDFLARE_R2_BUCKET_NAME?: string;
}

/**
 * Cloudflare R2 when it is configured, otherwise the local disk. apps/api and
 * apps/worker both use this, so that they read each other's files.
 */
export function createStorageProvider(settings: StorageSettings): StorageProvider {
  const {
    CLOUDFLARE_ACCOUNT_ID: accountId,
    CLOUDFLARE_R2_ACCESS_KEY_ID: accessKeyId,
    CLOUDFLARE_R2_SECRET_ACCESS_KEY: secretAccessKey,
    CLOUDFLARE_R2_BUCKET_NAME: bucket,
  } = settings;
  return accountId && accessKeyId && secretAccessKey && bucket
    ? new R2StorageProvider({ accountId, accessKeyId, secretAccessKey, bucket })
    : new LocalDiskStorageProvider(settings.UPLOADS_DIR);
}

/** For a log line at startup. */
export function describeStorage(settings: StorageSettings): string {
  return createStorageProvider(settings) instanceof R2StorageProvider
    ? `Cloudflare R2 bucket "${settings.CLOUDFLARE_R2_BUCKET_NAME}"`
    : `local folder "${settings.UPLOADS_DIR}" (Cloudflare R2 is not configured)`;
}
