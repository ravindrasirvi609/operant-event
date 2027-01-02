import { randomUUID } from 'node:crypto';
import { RateLimiterService } from '../src/common/rate-limit/rate-limiter.service';
import { TestPlatform } from './tenant-fixtures';

describe('Daily tasks', () => {
  let platform: TestPlatform;

  beforeAll(async () => {
    platform = await TestPlatform.start();
  });
  afterAll(() => platform.stop());

  it('can only be started with the secret', async () => {
    await platform.call('get', '/daily-tasks').expect(401);
    await platform
      .call('get', '/daily-tasks')
      .set('authorization', 'Bearer something-else')
      .expect(401);
  });

  it('runs every task, and forgets old rate limits', async () => {
    const old = { key: `old:${randomUUID()}`, count: 3 };
    const current = { key: `current:${randomUUID()}`, count: 3 };
    await platform.prisma.rateLimit.createMany({
      data: [
        { ...old, expiresAt: new Date(Date.now() - 1000) },
        { ...current, expiresAt: new Date(Date.now() + 60_000) },
      ],
    });

    await platform
      .call('get', '/daily-tasks')
      .set('authorization', `Bearer ${process.env.CRON_SECRET}`)
      .expect(200, { ok: true });

    const left = await platform.prisma.rateLimit.findMany({
      where: { key: { in: [old.key, current.key] } },
    });
    expect(left.map(({ key }) => key)).toEqual([current.key]);
  });
});

describe('Rate limits', () => {
  let platform: TestPlatform;
  let limiter: RateLimiterService;

  beforeAll(async () => {
    platform = await TestPlatform.start();
    limiter = platform.app.get(RateLimiterService, { strict: false });
  });
  afterAll(() => platform.stop());

  const limit = (windowSeconds = 60) => ({
    name: 'test',
    subject: randomUUID(),
    max: 3,
    windowSeconds,
  });

  it('counts attempts made at the same moment', async () => {
    const limits = [limit()];
    const attempts = await Promise.allSettled(
      Array.from({ length: 10 }, () => limiter.consume(limits)),
    );
    expect(attempts.filter((a) => a.status === 'fulfilled')).toHaveLength(3);
  });

  it('says how long to wait, and starts again after that', async () => {
    const limits = [limit(1)];
    for (let i = 0; i < 3; i++) await limiter.consume(limits);
    await expect(limiter.consume(limits)).rejects.toThrow('in 1 minute.');
    await new Promise((resolve) => setTimeout(resolve, 1100));
    await expect(limiter.consume(limits)).resolves.toBeUndefined();
  });

  it('gives an attempt back', async () => {
    const limits = [limit()];
    for (let i = 0; i < 3; i++) await limiter.consume(limits);
    await limiter.refund(limits);
    await expect(limiter.consume(limits)).resolves.toBeUndefined();
    await expect(limiter.consume(limits)).rejects.toThrow('Too many');
  });
});
