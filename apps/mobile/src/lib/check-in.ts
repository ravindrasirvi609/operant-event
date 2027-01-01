import { errorMessage, isOffline } from '@/api/errors';
import type { CheckinInput, CheckinResult } from '@/api/types';
import { isEmail } from './form';
import type { QueuedScan } from './scan-queue';

/** What the person at the door has to know about the last scan. */
export type Outcome =
  | { kind: 'done' | 'repeated'; attendee: CheckinResult['attendee']; at: string }
  | { kind: 'saved' }
  | { kind: 'refused'; reason: string };

/** What somebody typed instead of scanning: an email address or a registration number. */
export function typedTicket(text: string): Pick<CheckinInput, 'email' | 'registrationNumber'> {
  const value = text.trim();
  return isEmail(value) ? { email: value.toLowerCase() } : { registrationNumber: value.toUpperCase() };
}

interface Door {
  userId: string;
  organizationId: string;
  isOnline(): boolean;
  send(organizationId: string, input: CheckinInput): Promise<CheckinResult>;
  save(scan: QueuedScan): Promise<void>;
  now?(): Date;
}

/** Checks somebody in, or saves it for later when the server cannot be reached. */
export async function checkIn(input: CheckinInput, door: Door): Promise<Outcome> {
  const { userId, organizationId } = door;
  try {
    if (door.isOnline()) {
      const { checkin, reused, attendee } = await door.send(organizationId, input);
      return { kind: reused ? 'repeated' : 'done', attendee, at: checkin.checkedInAt };
    }
  } catch (error) {
    if (!isOffline(error)) {
      return { kind: 'refused', reason: errorMessage(error) };
    }
  }
  const scannedAt = (door.now?.() ?? new Date()).toISOString();
  await door.save({ userId, organizationId, input, scannedAt });
  return { kind: 'saved' };
}

/** A camera reports the same code many times a second. True when a code is worth sending. */
export function scanFilter(quietMs = 4_000, now = Date.now) {
  let last = '';
  let until = 0;
  return (code: string) => {
    const isNew = code !== last || now() > until;
    last = code;
    until = now() + quietMs;
    return isNew;
  };
}
