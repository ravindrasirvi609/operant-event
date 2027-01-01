import * as SecureStore from 'expo-secure-store';

export interface Tokens {
  accessToken: string;
  refreshToken: string;
}

const KEY = 'session';
// Readable after the first unlock, and never copied to another device by a backup.
const OPTIONS = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };

/** The phone's keychain or keystore. */
export const tokenStore = {
  async load(): Promise<Tokens | null> {
    const saved = await SecureStore.getItemAsync(KEY, OPTIONS);
    return saved ? (JSON.parse(saved) as Tokens) : null;
  },
  save: (tokens: Tokens) => SecureStore.setItemAsync(KEY, JSON.stringify(tokens), OPTIONS),
  clear: () => SecureStore.deleteItemAsync(KEY, OPTIONS),
};
