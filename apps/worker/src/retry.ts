import type { JobQueueName } from '@operant-event/jobs';

const EMAIL_ATTEMPTS = 6;

/**
 * A mail service that is down for some minutes costs nobody their email.
 * Exports and imports say themselves that they failed, so they never repeat.
 */
export function retryAfterFailure(
  queue: JobQueueName,
  deliveryCount: number,
): { afterSeconds: number } | { acknowledge: true } {
  if (queue !== 'email' || deliveryCount >= EMAIL_ATTEMPTS) {
    return { acknowledge: true };
  }
  return { afterSeconds: 30 * 2 ** (deliveryCount - 1) };
}
