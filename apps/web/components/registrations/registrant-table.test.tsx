import { screen } from '@testing-library/react';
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
    expect(await screen.findByText('Asha Rao')).toBeInTheDocument();
    expect(screen.getByText('Student · Early bird')).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText('Search registrants'), 'zz 1{Enter}');
    expect(await screen.findByText(/no registrations found/i)).toBeInTheDocument();
  });

  it('moves through the pages', async () => {
    renderWithApi(<RegistrantTable conferenceId="c-1" />, {
      'GET conferences/c-1/registrations?page=1': () => page({ total: 51 }),
      'GET conferences/c-1/registrations?page=2': () =>
        page({ page: 2, total: 51, items: [{ ...row, id: 'r-2', registrationNumber: 'REG-51' }] }),
    });
    await screen.findByText('REG-7');
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByText('REG-51')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
  });
});
