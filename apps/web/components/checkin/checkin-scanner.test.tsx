
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithApi } from '@/test/render-with-api';
import { CheckinScanner } from './checkin-scanner';

const attendee = { name: 'Ada Lovelace', registrationNumber: 'REG-000123', category: 'Student' };

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('CheckinScanner', () => {
  it('checks in via manual search without camera permission', async () => {
    const onCheckIn = vi.fn().mockResolvedValue({
      checkin: { id: 'checkin-1' },
      reused: false,
      attendee,
    });
    const user = userEvent.setup({ delay: null });

    render(<CheckinScanner conferenceId="conf-1" onCheckIn={onCheckIn} />);

    await user.type(screen.getByLabelText(/search/i), 'REG-000123');
    await user.click(screen.getByRole('button', { name: /check in/i }));

    await waitFor(() => {
      expect(onCheckIn).toHaveBeenCalledWith({
        conferenceId: 'conf-1',
        registrationNumber: 'REG-000123',
        checkinType: 'MAIN_EVENT',
        deviceId: expect.any(String),
      });
    });

    expect(await screen.findByText('Ada Lovelace')).toBeInTheDocument();
    expect(screen.getByText('Checked in. Student, REG-000123')).toBeInTheDocument();
  });

  it('shows a calm already-checked-in state when the response says reused', async () => {
    const onCheckIn = vi.fn().mockResolvedValue({
      checkin: { id: 'checkin-1', checkedInAt: '2027-03-01T10:00:00.000Z' },
      reused: true,
      attendee,
    });
    const user = userEvent.setup({ delay: null });

    render(<CheckinScanner conferenceId="conf-1" onCheckIn={onCheckIn} />);

    await user.type(screen.getByLabelText(/search/i), 'REG-000123');
    await user.click(screen.getByRole('button', { name: /check in/i }));

    expect(await screen.findByText(/already checked in/i)).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows an error and automatically dismisses it after a few seconds', async () => {
    const onCheckIn = vi.fn().mockRejectedValue(
      new Error('This registration is PENDING and cannot be checked in.'),
    );
    const user = userEvent.setup({ delay: null });

    render(<CheckinScanner conferenceId="conf-1" onCheckIn={onCheckIn} />);

    await user.type(screen.getByLabelText(/search/i), 'REG-000999');
    await user.click(screen.getByRole('button', { name: /check in/i }));

    expect(await screen.findByText(/This registration is PENDING/i)).toBeInTheDocument();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });

    expect(screen.queryByText(/This registration is PENDING/i)).not.toBeInTheDocument();
  });

  it('asks which session people check in to', async () => {
    const onCheckIn = vi.fn().mockResolvedValue({ checkin: { id: 'checkin-1' }, reused: false, attendee });
    const user = userEvent.setup({ delay: null });

    renderWithApi(<CheckinScanner conferenceId="conf-1" onCheckIn={onCheckIn} />, {
      'GET conferences/conf-1/program': () => [
        {
          id: 's-1',
          title: 'Opening',
          room: 'Hall A',
          startTime: '2027-03-01T04:30:00.000Z',
          endTime: '2027-03-01T05:30:00.000Z',
          conference: { timezone: 'Asia/Kolkata' },
        },
      ],
    });

    await user.selectOptions(screen.getByLabelText('Check-in type'), 'SESSION');
    await user.type(screen.getByLabelText(/search/i), 'REG-000123{Enter}');
    expect(screen.getByRole('button', { name: 'Check in' })).toBeDisabled();
    expect(await screen.findByText('Choose a session first.')).toBeInTheDocument();
    expect(onCheckIn).not.toHaveBeenCalled();

    await user.selectOptions(
      screen.getByLabelText('Session'),
      await screen.findByRole('option', { name: 'Opening, 1 Mar 2027, 10:00 – 11:00, Hall A' }),
    );
    await user.click(screen.getByRole('button', { name: 'Check in' }));
    await waitFor(() =>
      expect(onCheckIn).toHaveBeenCalledWith(
        expect.objectContaining({ checkinType: 'SESSION', sessionId: 's-1', registrationNumber: 'REG-000123' }),
      ),
    );
  });

  it('does not show an Allow re-entry toggle', () => {
    const onCheckIn = vi.fn();

    render(<CheckinScanner conferenceId="conf-1" onCheckIn={onCheckIn} />);

    expect(screen.queryByLabelText(/allow re-entry/i)).not.toBeInTheDocument();
  });
});
