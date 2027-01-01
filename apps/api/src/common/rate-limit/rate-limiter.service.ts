import {
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
  OnModuleDestroy,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import Redis from 'ioredis';
import type { Env } from '@operant-event/config';
import { ENV } from '../env/env.module';

export interface RateLimit {
  /** What is limited, e.g. 'login:ip'. */
  name: string;
  /** Who is limited, e.g. an address or email. Stored hashed. */
  subject: string;
  max: number;
  windowSeconds: number;
}

// Never creates the key: a counter that expired meanwhile must stay gone.
const DECREMENT_IF_PRESENT = `
if redis.call('exists', KEYS[1]) == 1 then return redis.call('decr', KEYS[1]) end
return 0`;

/**
 * Fixed-window counters in Redis, shared by every API instance.
 *
 * If Redis is unreachable requests are allowed: an outage should not stop
 * everyone from logging in.
 */
@Injectable()
export class RateLimiterService implements OnModuleDestroy {
  private readonly logger = new Logger(RateLimiterService.name);
  private readonly redis: Redis;

  constructor(@Inject(ENV) env: Env) {
    this.redis = new Redis(env.REDIS_URL, {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      commandTimeout: 1000,
    });
    this.redis.on('error', (error) =>
      this.logger.error(`Redis connection error: ${error.message}`),
    );
  }

  onModuleDestroy(): void {
    this.redis.disconnect();
  }

  /**
   * Counts one attempt against each limit in order; throws 429 at the first one
   * exceeded. Later limits are left untouched, so list the narrowest first: an
   * attempt that was already refused must not use up a wider allowance.
   */
  async consume(limits: RateLimit[]): Promise<void> {
    let retryAfterSeconds = 0;
    try {
      for (const limit of limits) {
        const key = this.key(limit);
        const results = await this.redis
          .multi()
          .set(key, 0, 'EX', limit.windowSeconds, 'NX')
          .incr(key)
          .ttl(key)
          .exec();
        const count = Number(results?.[1]?.[1] ?? 0);
        const ttl = Number(results?.[2]?.[1] ?? 0);
        if (count > limit.max) {
          retryAfterSeconds = Math.max(ttl, 1);
          break;
        }
      }
    } catch (error) {
      this.logger.error(
        `Rate limiting skipped: ${error instanceof Error ? error.message : String(error)}`,
      );
      return;
    }
    if (retryAfterSeconds > 0) {
      const minutes = Math.ceil(retryAfterSeconds / 60);
      throw new HttpException(
        `Too many attempts. Please try again in ${minutes} minute${minutes === 1 ? '' : 's'}.`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  /** Takes back an attempt that turned out to be legitimate. */
  async refund(limits: RateLimit[]): Promise<void> {
    try {
      for (const limit of limits) {
        await this.redis.eval(DECREMENT_IF_PRESENT, 1, this.key(limit));
      }
    } catch (error) {
      this.logger.error(
        `Rate limit refund skipped: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  private key({ name, subject }: RateLimit): string {
    const digest = createHash('sha256').update(subject).digest('hex');
    return `rate-limit:${name}:${digest}`;
  }
}
