import { Logger } from '@nestjs/common';
import type { Env } from '@operant-event/config';
import { RateLimiterService } from './rate-limiter.service';

describe('RateLimiterService', () => {
  it('lets requests through when Redis is unreachable', async () => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    // Nothing listens on port 1.
    const limiter = new RateLimiterService({
      REDIS_URL: 'redis://127.0.0.1:1',
    } as Env);
    const limits = [
      { name: 'test', subject: 'someone', max: 0, windowSeconds: 60 },
    ];

    await expect(limiter.consume(limits)).resolves.toBeUndefined();
    await expect(limiter.refund(limits)).resolves.toBeUndefined();

    limiter.onModuleDestroy();
  });
});
