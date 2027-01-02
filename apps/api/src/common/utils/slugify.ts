import { randomBytes } from 'node:crypto';

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/['’]/g, '') // apostrophes are dropped, not treated as a word boundary
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

/** For a name in a script without Latin letters, such as Hindi, a random one. */
export const slugOr = (prefix: string, input: string): string =>
  slugify(input) || `${prefix}-${randomBytes(4).toString('hex')}`;
