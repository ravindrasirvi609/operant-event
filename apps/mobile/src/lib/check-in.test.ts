import { ApiError } from '@/api/errors';
import type { CheckinInput, CheckinResult } from '@/api/types';
import { checkIn, scanFilter, typedTicket } from './check-in';

const input: CheckinInput = { conferenceId: 'c', checkinType: 'MAIN_EVENT', deviceId: 'd', qrCode: 'code' };
const attendee = { name: 'Asha Rao', registrationNumber: 'REG-1', category: 'Delegate' };
const result = (reused: boolean) =>
  ({ reused, attendee, checkin: { checkedInAt: '2027-03-01T04:00:00.000Z' } }) as CheckinResult;

function door(send: () => Promise<CheckinResult>, online = true) {
  const save = jest.fn().mockResolvedValue(undefined);
  return { userId: 'staff', organizationId: 'org', isOnline: () => online, send: jest.fn(send), save };
}

it('says who came in, and whether they were here before', async () => {
  expect(
    await checkIn(
      input,
      door(async () => result(false)),
    ),
  ).toMatchObject({ kind: 'done', attendee });
  expect(
    await checkIn(
      input,
      door(async () => result(true)),
    ),
  ).toMatchObject({ kind: 'repeated' });
});

it('saves the scan when the server cannot be reached', async () => {
  const at = door(() => Promise.reject(new ApiError(0, 'No connection')));
  expect(await checkIn(input, at)).toEqual({ kind: 'saved' });
  expect(at.save).toHaveBeenCalledWith(
    expect.objectContaining({ userId: 'staff', organizationId: 'org', input }),
  );
});

it('does not even try without a connection', async () => {
  const at = door(async () => result(false), false);
  expect(await checkIn(input, at)).toEqual({ kind: 'saved' });
  expect(at.send).not.toHaveBeenCalled();
});

it('never saves a ticket the server refused', async () => {
  const at = door(() => Promise.reject(new ApiError(404, 'No matching registration found.')));
  expect(await checkIn(input, at)).toEqual({ kind: 'refused', reason: 'No matching registration found.' });
  expect(at.save).not.toHaveBeenCalled();
});

it('reads typed text as an email address or a registration number', () => {
  expect(typedTicket(' Asha@Example.org ')).toEqual({ email: 'asha@example.org' });
  expect(typedTicket('reg-000012')).toEqual({ registrationNumber: 'REG-000012' });
});

it('sends a code once while it stays in front of the camera', () => {
  let time = 0;
  const isNew = scanFilter(4_000, () => time);
  expect(isNew('a')).toBe(true);
  time = 3_000;
  expect(isNew('a')).toBe(false);
  time = 6_000;
  expect(isNew('a')).toBe(false);
  expect(isNew('b')).toBe(true);
  time = 20_000;
  expect(isNew('b')).toBe(true);
});
