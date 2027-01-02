import type { Env } from '@operant-event/config';
import { runJob } from '@operant-event/jobs';
import { send } from '@vercel/queue';
import type { PrismaService } from '../prisma/prisma.service';
import { JobQueueService } from './job-queue.service';

jest.mock('@vercel/queue', () => ({ send: jest.fn() }));
jest.mock('@operant-event/jobs', () => ({
  runJob: jest.fn().mockResolvedValue(undefined),
}));

const email = { to: 'jane@example.com', subject: 'Hello', body: 'World' };
const queueWith = (env: Partial<Env>) =>
  new JobQueueService(
    { UPLOADS_DIR: '/tmp/uploads', ...env } as Env,
    {} as PrismaService,
  );

describe('JobQueueService.add', () => {
  beforeEach(() => jest.clearAllMocks());

  it('hands the job to Vercel Queues on Vercel', async () => {
    await queueWith({ VERCEL: '1' }).add('email', email);

    expect(send).toHaveBeenCalledWith('email', email);
    expect(runJob).not.toHaveBeenCalled();
  });

  it('does the job itself anywhere else', async () => {
    const queue = queueWith({});

    await queue.add('csv-export', { exportJobId: 'job-1' });
    await queue.onModuleDestroy();

    expect(send).not.toHaveBeenCalled();
    expect(runJob).toHaveBeenCalledWith(
      'csv-export',
      { exportJobId: 'job-1' },
      expect.any(String),
      expect.anything(),
    );
  });
});
