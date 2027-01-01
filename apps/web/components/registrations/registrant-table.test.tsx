import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderWithApi } from '@/test/render-with-api';
import { RegistrantTable } from './registrant-table';

const row = {
  id: 'r-1',
  registrationNumber: 'REG-7',
  status: 'CONFIRMED',
  totalAmount: '100',
  currency: 'INR',
  registeredAt: '2027-01-01T10:00:00.000Z',
  user: { id: 'u-1', firstName: 'Asha', lastName: 'Rao', email: 'asha@example.com' },
  registrationType: { name: 'Early bird', category: { name: 'Student' } },
};
const page = (overrides: object) => ({ items: [row], total: 1, page: 1, pageSize: 50, ...overrides });

describe('RegistrantTable', () => {
  it('searches on the server and says when nobody matches', async () => {
    renderWithApi(<RegistrantTable conferenceId="c-1" />, {
      'GET conferences/c-1/registrations?page=1': () => page({}),
      'GET conferences/c-1/registrations?page=1&search=zz+1': () => page({ items: [], total: 0 }),
    });
    expect(await screen.findByRole('cell', { name: /Asha Rao/ })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'Student · Early bird' })).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText('Search registrants'), 'zz 1{Enter}');
    expect(await screen.findByText(/no registrants match/i)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(await screen.findByRole('cell', { name: /Asha Rao/ })).toBeInTheDocument();
    expect(screen.getByLabelText('Search registrants')).toHaveValue('');
  });

  it('filters by status from the first page', async () => {
    const calls = renderWithApi(<RegistrantTable conferenceId="c-1" />, {
      'GET conferences/c-1/registrations?page=1': () => page({ total: 51 }),
      'GET conferences/c-1/registrations?page=2': () => page({ page: 2, total: 51 }),
      'GET conferences/c-1/registrations?page=1&status=CONFIRMED': () => page({}),
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Next' }));
    await userEvent.click(screen.getByRole('combobox', { name: 'Status' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Confirmed' }));
    await waitFor(() => expect(calls).toContain('GET conferences/c-1/registrations?page=1&status=CONFIRMED'));
  });

  it('says so when nobody has registered yet', async () => {
    renderWithApi(<RegistrantTable conferenceId="c-1" />, {
      'GET conferences/c-1/registrations?page=1': () => page({ items: [], total: 0 }),
    });
    expect(await screen.findByText('No registrants yet')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Clear filters' })).not.toBeInTheDocument();
  });

  it('moves through the pages', async () => {
    renderWithApi(<RegistrantTable conferenceId="c-1" />, {
      'GET conferences/c-1/registrations?page=1': () => page({ total: 51 }),
      'GET conferences/c-1/registrations?page=2': () =>
        page({ page: 2, total: 51, items: [{ ...row, id: 'r-2', registrationNumber: 'REG-51' }] }),
    });
    await screen.findByRole('cell', { name: 'REG-7' });
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByRole('cell', { name: 'REG-51' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
  });
});
