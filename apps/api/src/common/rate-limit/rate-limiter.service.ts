import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';

export interface RateLimit {
  /** What is limited, e.g. 'login:ip'. */
  name: string;
  /** Who is limited, e.g. an address or email. Stored hashed. */
  subject: string;
  max: number;
  windowSeconds: number;
}

/** Fixed-window counters in the database, shared by every API instance. */
@Injectable()
export class RateLimiterService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Counts one attempt against each limit in order; throws 429 at the first one
   * exceeded. Later limits are left untouched, so list the narrowest first: an
   * attempt that was already refused must not use up a wider allowance.
   */
  async consume(limits: RateLimit[]): Promise<void> {
    for (const limit of limits) {
      const now = new Date();
      const expiresAt = new Date(now.getTime() + limit.windowSeconds * 1000);
      // One statement, so that attempts at the same moment are all counted.
      const [counter] = await this.prisma.$queryRaw<
        { count: number; expiresAt: Date }[]
      >`
        INSERT INTO "rate_limits" ("key", "count", "expiresAt")
        VALUES (${this.key(limit)}, 1, ${expiresAt})
        ON CONFLICT ("key") DO UPDATE SET
          "count" = CASE WHEN "rate_limits"."expiresAt" <= ${now}
            THEN 1 ELSE "rate_limits"."count" + 1 END,
          "expiresAt" = CASE WHEN "rate_limits"."expiresAt" <= ${now}
            THEN EXCLUDED."expiresAt" ELSE "rate_limits"."expiresAt" END
        RETURNING "count", "expiresAt"`;
      if (counter.count > limit.max) {
        const minutes = Math.max(
          Math.ceil((counter.expiresAt.getTime() - now.getTime()) / 60_000),
          1,
        );
        throw new HttpException(
          `Too many attempts. Please try again in ${minutes} minute${minutes === 1 ? '' : 's'}.`,
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
    }
  }

  /** Takes back an attempt that turned out to be legitimate. */
  async refund(limits: RateLimit[]): Promise<void> {
    await this.prisma.rateLimit.updateMany({
      where: {
        key: { in: limits.map((limit) => this.key(limit)) },
        count: { gt: 0 },
        expiresAt: { gt: new Date() },
      },
      data: { count: { decrement: 1 } },
    });
  }

  async deleteExpired(): Promise<void> {
    await this.prisma.rateLimit.deleteMany({
      where: { expiresAt: { lte: new Date() } },
    });
  }

  private key({ name, subject }: RateLimit): string {
    const digest = createHash('sha256').update(subject).digest('hex');
    return `${name}:${digest}`;
  }
}
