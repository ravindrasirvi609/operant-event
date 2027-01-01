import type { RateLimit } from '../common/rate-limit/rate-limiter.service';

const QUARTER_HOUR = 15 * 60;
const HOUR = 60 * 60;

const normalize = (email: string) => email.trim().toLowerCase();

/**
 * Only failed logins count. The tight limit is per account *and* address, so
 * a stranger guessing passwords cannot lock the real owner out. Order matters:
 * see RateLimiterService.consume.
 */
export function loginLimits(email: string, ip: string): RateLimit[] {
  const account = normalize(email);
  return [
    {
      name: 'login:account-ip',
      subject: `${account}|${ip}`,
      max: 10,
      windowSeconds: QUARTER_HOUR,
    },
    { name: 'login:ip', subject: ip, max: 50, windowSeconds: QUARTER_HOUR },
    {
      name: 'login:account',
      subject: account,
      max: 100,
      windowSeconds: QUARTER_HOUR,
    },
  ];
}

export function passwordResetLimits(email: string, ip: string): RateLimit[] {
  return [
    {
      name: 'password-reset:account',
      subject: normalize(email),
      max: 5,
      windowSeconds: HOUR,
    },
    { name: 'password-reset:ip', subject: ip, max: 50, windowSeconds: HOUR },
  ];
}

/** Generous: everyone on a venue's Wi-Fi can share one address. */
export function registrationLimits(ip: string): RateLimit[] {
  return [{ name: 'register:ip', subject: ip, max: 100, windowSeconds: HOUR }];
}
