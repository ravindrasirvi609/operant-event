/** Accounts keep an address as it was typed, so Asha@x.org and asha@x.org are one person. */
export const normalizeEmail = (email: string): string =>
  email.trim().toLowerCase();

export const isSameEmail = (
  a: string | null | undefined,
  b: string | null | undefined,
): boolean => Boolean(a && b) && normalizeEmail(a!) === normalizeEmail(b!);
