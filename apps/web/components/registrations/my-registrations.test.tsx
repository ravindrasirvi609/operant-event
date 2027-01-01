import { screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { renderWithApi } from '@/test/render-with-api';
import { MyRegistrations } from './my-registrations';

it('lists what the person registered for', async () => {
  renderWithApi(<MyRegistrations />, {
    'GET registrations/mine': () => [
      {
        id: 'r-1',
        registrationNumber: 'REG-7',
        status: 'PENDING',
        conference: { id: 'c-1', name: 'APTICON', startDate: '2027-03-01T00:00:00.000Z' },
        registrationType: { name: 'Early bird', category: { name: 'Student' } },
      },
    ],
  });
  expect(await screen.findByRole('link', { name: /APTICON/ })).toHaveAttribute('href', '/registrations/r-1');
  expect(screen.getByText('Pending payment')).toBeInTheDocument();
});
