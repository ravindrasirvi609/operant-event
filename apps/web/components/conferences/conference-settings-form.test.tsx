import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import type { ConferenceSetting } from '@/lib/conferences/types';
import { renderWithApi } from '@/test/render-with-api';
import { ConferenceSettingsForm } from './conference-settings-form';

it('clears a date that was emptied', async () => {
  const save = vi.fn();
  const settings = {
    conferenceId: 'c-1', abstractEnabled: true, abstractStartDate: null, abstractEndDate: '2027-02-01T12:00:00.000Z',
    reviewEnabled: false, reviewMode: 'SINGLE_BLIND', registrationEnabled: false, registrationStartDate: null,
    registrationEndDate: null, paymentEnabled: false, paymentMode: 'MANUAL', manualPaymentInstructions: null,
    certificateEnabled: false, checkinEnabled: false,
  } as ConferenceSetting;
  renderWithApi(<ConferenceSettingsForm conferenceId="c-1" settings={settings} />, {
    'PUT conferences/c-1/settings': save,
  });
  await userEvent.click(screen.getByRole('button', { name: 'Edit settings' }));
  await userEvent.clear(screen.getAllByLabelText('Closes')[0]);
  await userEvent.click(screen.getByRole('button', { name: 'Save settings' }));
  await waitFor(() => expect(save).toHaveBeenCalledWith(expect.objectContaining({ abstractEndDate: null })));
});
