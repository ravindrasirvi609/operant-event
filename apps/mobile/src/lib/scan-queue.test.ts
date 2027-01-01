import { ApiError } from '@/api/errors';
import { ScanQueue, type QueuedScan } from './scan-queue';

const scan = (qrCode: string, userId = 'staff'): QueuedScan => ({
  userId,
  organizationId: 'org',
  input: { conferenceId: 'c', checkinType: 'MAIN_EVENT', deviceId: 'd', qrCode },
  scannedAt: '2027-01-01T00:00:00.000Z',
});
const offline = new ApiError(0, 'No connection');

function setup() {
  const saved = new Map<string, string>();
  const storage = {
    get: async (key: string) => saved.get(key) ?? null,
    set: async (key: string, value: string) => void saved.set(key, value),
  };
  return { queue: new ScanQueue(storage), reopened: () => new ScanQueue(storage) };
}
const codes = (queue: ScanQueue) => queue.snapshot().waiting.map(({ input }) => input.qrCode);

it('keeps scans when the app is closed and opened again', async () => {
  const { queue, reopened } = setup();
  await queue.add(scan('a'));
  const next = reopened();
  await next.load();
  expect(codes(next)).toEqual(['a']);
});

it('sends in order and stops when the connection drops', async () => {
  const { queue } = setup();
  for (const code of ['a', 'b', 'c']) await queue.add(scan(code));
  const sent: string[] = [];
  await queue.flush('staff', async ({ input }) => {
    if (input.qrCode === 'b') throw offline;
    sent.push(input.qrCode!);
  });
  expect(sent).toEqual(['a']);
  expect(codes(queue)).toEqual(['b', 'c']);
});

it('sets a refused scan aside and carries on', async () => {
  const { queue } = setup();
  for (const code of ['bad', 'good']) await queue.add(scan(code));
  await queue.flush('staff', async ({ input }) => {
    if (input.qrCode === 'bad') throw new ApiError(404, 'No matching registration found.');
  });
  expect(codes(queue)).toEqual([]);
  expect(queue.snapshot().rejected).toMatchObject([
    { input: { qrCode: 'bad' }, reason: 'No matching registration found.' },
  ]);
  await queue.dismissRejected('staff');
  expect(queue.snapshot().rejected).toEqual([]);
});

it.each([401, 429, 503])('keeps the scan after status %s', async (status) => {
  const { queue } = setup();
  await queue.add(scan('a'));
  await queue.flush('staff', () => Promise.reject(new ApiError(status, '')));
  expect(codes(queue)).toEqual(['a']);
});

it('does not lose a scan made while sending, nor send one twice', async () => {
  const { queue } = setup();
  await queue.add(scan('a'));
  const sent: string[] = [];
  const send = async ({ input }: QueuedScan) => {
    if (input.qrCode === 'a') await queue.add(scan('b'));
    sent.push(input.qrCode!);
  };
  await Promise.all([queue.flush('staff', send), queue.flush('staff', send)]);
  expect(sent).toEqual(['a', 'b']);
  expect(codes(queue)).toEqual([]);
});

it("never sends another person's scans", async () => {
  const { queue } = setup();
  await queue.add(scan('theirs', 'someone-else'));
  const send = jest.fn();
  await queue.flush('staff', send);
  expect(send).not.toHaveBeenCalled();
  await queue.forget('staff');
  expect(codes(queue)).toEqual(['theirs']);
});
