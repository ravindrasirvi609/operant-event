import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { ProgramSession } from '@/lib/program/types';
import { SessionForm } from './session-form';

vi.mock('@/hooks/use-conferences', () => ({
  useConference: () => ({
    isPending: false,
    data: { name: 'APTICON', startDate: '2027-03-04T00:00:00.000Z', endDate: '2027-03-06T00:00:00.000Z', timezone: 'America/New_York' },
  }),
}));

const session: ProgramSession = {
  id: 's-1',
  conferenceId: 'c-1',
  conference: { timezone: 'America/New_York' },
  trackId: null,
  title: 'Opening',
  description: null,
  room: 'Hall A',
  sessionDate: '2027-03-04T00:00:00.000Z',
  startTime: '2027-03-04T15:00:00.000Z',
  endTime: '2027-03-04T16:30:00.000Z',
  sessionType: null,
  chairId: null,
  coChairId: null,
  status: 'DRAFT',
};

describe('SessionForm', () => {
  it('shows and keeps the times of the event when somebody elsewhere edits the title', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<SessionForm conferenceId="c-1" session={session} onSubmit={onSubmit} submitLabel="Save" />);
    expect(screen.getByLabelText('Start')).toHaveValue('10:00');
    expect(screen.getByLabelText('End')).toHaveValue('11:30');

    await userEvent.type(screen.getByLabelText('Title'), ' session');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    // Without an offset, so that the API reads them on the event's clock.
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Opening session',
        startTime: '2027-03-04T10:00:00',
        endTime: '2027-03-04T11:30:00',
      }),
    );
  });
});
