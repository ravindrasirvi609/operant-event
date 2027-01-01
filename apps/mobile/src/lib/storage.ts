import Storage from 'expo-sqlite/kv-store';

/** Plain device storage for things that are not secret. Tokens live in token-store.ts. */
export const storage = {
  get: (key: string): Promise<string | null> => Storage.getItem(key),
  set: (key: string, value: string): Promise<void> => Storage.setItem(key, value),
  remove: (key: string): Promise<void> => Storage.removeItem(key),
};
