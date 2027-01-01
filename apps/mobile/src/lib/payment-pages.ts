import { storage } from './storage';

/** Payment pages stop working after a day. */
const LIFETIME = 86_400_000;
const key = (registrationId: string) => `payment-page-${registrationId}`;

export const paymentPages = {
  save: (registrationId: string, address: string) =>
    storage.set(key(registrationId), JSON.stringify({ address, until: Date.now() + LIFETIME })),

  /** null when there is none, or it is too old to use. */
  async find(registrationId: string): Promise<string | null> {
    const saved = await storage.get(key(registrationId));
    if (!saved) {
      return null;
    }
    const { address, until } = JSON.parse(saved) as { address: string; until: number };
    if (until > Date.now()) {
      return address;
    }
    await storage.remove(key(registrationId));
    return null;
  },
};
