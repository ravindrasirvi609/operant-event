import { randomBytes } from 'node:crypto';

/** What the QR code of a ticket contains. */
export function generateQrCode(): string {
  return randomBytes(8).toString('hex').toUpperCase();
}

/** A new registration waits for its payment; without anything to pay its ticket is ready at once. */
export function newRegistrationState(
  price: { toString(): string },
): { status: 'PENDING' } | { status: 'CONFIRMED'; qrCode: string } {
  return Number(price.toString()) === 0
    ? { status: 'CONFIRMED', qrCode: generateQrCode() }
    : { status: 'PENDING' };
}
