import { randomUUID } from 'expo-crypto';
import { storage } from './storage';

const KEY = 'device-id';

/** A random name for this installation, so that organizers can tell scanners apart. */
export async function deviceId(): Promise<string> {
  const saved = await storage.get(KEY);
  if (saved) {
    return saved;
  }
  const created = `mobile-${randomUUID()}`;
  await storage.set(KEY, created);
  return created;
}
