import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { expect, it, vi } from 'vitest';
import { renderWithApi } from '@/test/render-with-api';
import { ExhibitorForm } from './exhibitor-form';

vi.mock('sonner', () => ({ toast: { error: vi.fn() } }));

const exhibitor = {
  id: 'e-1', conferenceId: 'c-1', companyName: 'Acme', boothNumber: 'A-12', contactPerson: 'Jo',
  paymentStatus: 'PENDING' as const, staff: [],
};

it('clears a field that was emptied', async () => {
  const save = vi.fn();
  renderWithApi(<ExhibitorForm conferenceId="c-1" exhibitor={exhibitor} />, { 'PATCH exhibitors/e-1': save });
  await userEvent.clear(screen.getByLabelText(/booth/i));
  await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
  await waitFor(() =>
    expect(save).toHaveBeenCalledWith({ companyName: 'Acme', boothNumber: null, contactPerson: 'Jo' }),
  );
});

it('says when saving failed, and stays open', async () => {
  const onSaved = vi.fn();
  renderWithApi(<ExhibitorForm conferenceId="c-1" exhibitor={exhibitor} onSaved={onSaved} />, {
    'PATCH exhibitors/e-1': () => {
      throw new Error('This booth is taken.');
    },
  });
  await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
  await waitFor(() => expect(toast.error).toHaveBeenCalledWith('This booth is taken.'));
  expect(onSaved).not.toHaveBeenCalled();
});
