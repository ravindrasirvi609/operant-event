import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { useDeleteAccount } from '@/api/account';
import { ApiError } from '@/api/errors';
import { confirm } from '@/lib/confirm';
import { DeleteAccountScreen } from './delete-account';

const mockSignOut = jest.fn(async () => undefined);
jest.mock('@/api/account', () => ({
  useDeleteAccount: jest.fn(),
  useMe: () => ({ data: { id: 'user-1' } }),
}));
jest.mock('@/lib/confirm', () => ({ confirm: jest.fn() }));
jest.mock('@/session/session-provider', () => ({ useSession: () => ({ signOut: mockSignOut }) }));
jest.mock('@/lib/scan-queue', () => ({
  scanQueue: { load: jest.fn(), snapshot: () => ({ waiting: [] }), forget: jest.fn() },
}));

const mutate = jest.fn();
const open = (state: object) => {
  jest.mocked(useDeleteAccount).mockReturnValue({ mutate, ...state } as never);
  return render(<DeleteAccountScreen />);
};

beforeEach(() => jest.clearAllMocks());

it.each([
  [true, 1],
  [false, 0],
])('deletes only after a confirmation (%s)', async (sure, calls) => {
  jest.mocked(confirm).mockResolvedValue(sure);
  await open({});
  await fireEvent.changeText(screen.getByLabelText('Password'), 'my-password');
  await fireEvent.press(screen.getByText('Delete account'));
  await waitFor(() => expect(confirm).toHaveBeenCalled());
  expect(mutate).toHaveBeenCalledTimes(calls);
});

it('says why the account was not deleted', async () => {
  await open({ isError: true, error: new ApiError(409, 'This password is not correct.') });
  expect(screen.getByText('This password is not correct.')).toBeTruthy();
});

it('says when the account is deleted, then signs out', async () => {
  await open({ data: { deletesAt: '2027-02-01T12:00:00.000Z' } });
  expect(screen.getByText(/1 Feb(ruary)? 2027/)).toBeTruthy();
  await fireEvent.press(screen.getByText('Done'));
  await waitFor(() => expect(mockSignOut).toHaveBeenCalled());
});
