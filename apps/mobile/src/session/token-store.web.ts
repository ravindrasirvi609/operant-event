import type { Tokens } from './token-store';

let current: Tokens | null = null;

/** The browser build is only a preview, so it forgets the tokens on reload instead of leaving them readable. */
export const tokenStore = {
  load: async () => current,
  save: async (tokens: Tokens) => void (current = tokens),
  clear: async () => void (current = null),
};
