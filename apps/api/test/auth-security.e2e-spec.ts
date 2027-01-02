import { randomInt, randomUUID } from 'node:crypto';
import {
  AUTH_MAILER,
  type AuthMailer,
} from '../src/auth/auth-mailer.interface';
import { PASSWORD, TestPlatform } from './tenant-fixtures';

describe('Account security', () => {
  let platform: TestPlatform;
  let ip: string;

  beforeAll(async () => {
    platform = await TestPlatform.start();
  });
  // The web app runs beside the API and passes the visitor's address along.
  // A fresh address per test keeps counters from earlier runs out of the way.
  beforeEach(() => {
    ip = `10.${randomInt(256)}.${randomInt(256)}.${randomInt(256)}`;
  });
  afterAll(() => platform.stop());

  const login = (email: string, password: string, from = ip) =>
    platform
      .call('post', '/auth/login', { body: { email, password } })
      .set('x-forwarded-for', from);

  const repeat = async (times: number, attempt: () => PromiseLike<unknown>) => {
    for (let i = 0; i < times; i++) {
      await attempt();
    }
  };

  it('leaves password hashes out of every user query by default', async () => {
    const { userId } = await platform.createUser('anyone');
    const user = await platform.prisma.user.findUniqueOrThrow({
      where: { id: userId },
    });
    expect(user).not.toHaveProperty('passwordHash');
  });

  it.each(['SUSPENDED', 'DEACTIVATED'] as const)(
    'does not renew the session of a %s account',
    async (status) => {
      const user = await platform.createUser('blocked');
      await platform.prisma.user.update({
        where: { id: user.userId },
        data: { status },
      });
      await platform
        .call('post', '/auth/refresh', {
          body: { refreshToken: user.refreshToken },
        })
        .expect(401);
    },
  );

  it('renews the session of an active account', async () => {
    const user = await platform.createUser('active');
    await platform
      .call('post', '/auth/refresh', {
        body: { refreshToken: user.refreshToken },
      })
      .expect(201);
  });

  describe('a session', () => {
    const renew = (refreshToken: string) =>
      platform.call('post', '/auth/refresh', { body: { refreshToken } });
    const sessions = async (token: string) =>
      (await platform.call('get', '/auth/sessions', { token }).expect(200))
        .body as { id: string }[];

    it('can be renewed again when the answer got lost, for a minute', async () => {
      const user = await platform.createUser('commuter');
      const both = await Promise.all([
        renew(user.refreshToken),
        renew(user.refreshToken),
      ]);
      expect(both.map(({ status }) => status)).toEqual([201, 201]);
      await platform.prisma.session.updateMany({
        where: { userId: user.userId, rotatedAt: { not: null } },
        data: { rotatedAt: new Date(Date.now() - 61_000) },
      });
      await renew(user.refreshToken).expect(401);
      await renew(both[0].body.refreshToken as string).expect(201);
    });

    it('stays ended after signing out, also for the token before', async () => {
      const user = await platform.createUser('leaver');
      const { body } = await renew(user.refreshToken).expect(201);
      await platform
        .call('post', '/auth/logout', {
          body: { refreshToken: body.refreshToken },
        })
        .expect(204);
      await renew(body.refreshToken as string).expect(401);
      await renew(user.refreshToken).expect(401);
      expect(await sessions(user.token)).toEqual([]);
    });

    it('is listed while it lasts, and can be ended from another device', async () => {
      const user = await platform.createUser('traveller');
      const other = await login(user.email, PASSWORD).expect(201);
      await platform.prisma.session.create({
        data: {
          userId: user.userId,
          refreshTokenHash: randomUUID(),
          expiresAt: new Date(Date.now() - 1000),
        },
      });
      const [newest, ...rest] = await sessions(user.token);
      expect(rest).toHaveLength(1);
      await platform
        .call('delete', `/auth/sessions/${newest.id}`, { token: user.token })
        .expect(204);
      await renew(other.body.refreshToken as string).expect(401);
      await renew(user.refreshToken).expect(201);
    });
  });

  it('knows an address however its capitals are typed', async () => {
    const user = await platform.createUser('Mixed');
    const typed = user.email.toUpperCase();
    await login(typed, PASSWORD).expect(201);
    await platform
      .call('post', '/auth/register', {
        body: {
          email: typed,
          password: 'another-password',
          firstName: 'A',
          lastName: 'B',
        },
      })
      .set('x-forwarded-for', ip)
      .expect(409);
  });

  it('creates the account even when no email can be sent', async () => {
    jest
      .spyOn(
        platform.app.get<AuthMailer>(AUTH_MAILER, { strict: false }),
        'sendEmailVerification',
      )
      .mockRejectedValueOnce(new Error('No mail today.'));
    const email = `Unlucky-${randomUUID()}@Example.com`;
    const { body } = await platform
      .call('post', '/auth/register', {
        body: { email, password: PASSWORD, firstName: 'A', lastName: 'B' },
      })
      .set('x-forwarded-for', ip)
      .expect(201);
    expect(body.email).toBe(email.toLowerCase());
    await login(email, PASSWORD).expect(201);
  });

  it('accepts only the first of several reset links', async () => {
    const { email } = await platform.createUser('forgetful');
    const ask = () =>
      platform
        .call('post', '/auth/password-reset/request', { body: { email } })
        .set('x-forwarded-for', ip)
        .expect(204);
    await ask();
    await ask();
    const [first, second] = platform.sent
      .filter(({ to }) => to === email)
      .map((sent) => sent.arguments[0]);
    const confirm = (token: unknown) =>
      platform.call('post', '/auth/password-reset/confirm', {
        body: { token, newPassword: 'another-password' },
      });
    await confirm(second).expect(204);
    await confirm(first).expect(401);
  });

  it('blocks repeated wrong passwords for one account', async () => {
    const { email } = await platform.createUser('target');
    await repeat(10, () => login(email, 'wrong').expect(401));
    await login(email, 'wrong').expect(429);
    await login(email.toUpperCase(), 'wrong').expect(429);
  });

  it('counts simultaneous wrong passwords', async () => {
    const { email } = await platform.createUser('target');
    const responses = await Promise.all(
      Array.from({ length: 20 }, () => login(email, 'wrong')),
    );
    expect(responses.filter(({ status }) => status === 401)).toHaveLength(10);
    expect(responses.filter(({ status }) => status === 429)).toHaveLength(10);
  });

  it('does not lock the owner out when someone else guesses their password', async () => {
    const { email } = await platform.createUser('target');
    await repeat(11, () => login(email, 'wrong', '203.0.113.7'));
    await login(email, PASSWORD).expect(201);
  });

  it('does not lock the owner out when one stranger keeps trying while blocked', async () => {
    const { email } = await platform.createUser('target');
    await repeat(110, () => login(email, 'wrong', '203.0.113.8'));
    await login(email, PASSWORD).expect(201);
  });

  it('does not count successful logins', async () => {
    const { email } = await platform.createUser('regular');
    await repeat(12, () => login(email, PASSWORD).expect(201));
  });

  it('blocks one address that tries many accounts', async () => {
    await repeat(50, () =>
      login(`${randomUUID()}@example.com`, 'wrong').expect(401),
    );
    await login(`${randomUUID()}@example.com`, 'wrong').expect(429);
  });

  it('limits password reset emails per account', async () => {
    const { email } = await platform.createUser('reset');
    const reset = () =>
      platform
        .call('post', '/auth/password-reset/request', { body: { email } })
        .set('x-forwarded-for', ip);
    await repeat(5, () => reset().expect(204));
    await reset().expect(429);
  });
});
