import { screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { renderWithApi } from '@/test/render-with-api';
import { OrderStatusView } from './order-status-view';

const order = { id: 'o-1', orderNumber: 'ORD-1', registrationId: 'r-1', total: 500, currency: 'INR', status: 'PENDING' };

it.each([
  ['leads to the payment step of an unpaid order', [], /^This order is not paid yet\.$/, 'Go to payment'],
  [
    'says when the organizer still has to check the payment',
    [{ id: 'p-1', provider: 'MANUAL', status: 'PENDING' }],
    /The organizer checks your payment/,
    'View payment details',
  ],
])('%s', async (_, payments, text, link) => {
  renderWithApi(<OrderStatusView orderId="o-1" />, {
    'GET orders/o-1': () => order,
    'GET orders/o-1/invoice': () => null,
    'GET registrations/r-1/orders': () => ({ order: { ...order, payments }, paymentMode: 'MANUAL' }),
  });
  expect(await screen.findByText(text)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: link })).toHaveAttribute('href', '/registrations/r-1/checkout');
});

it('downloads the invoice as the person who paid, who has no organization', async () => {
  renderWithApi(<OrderStatusView orderId="o-1" />, {
    'GET orders/o-1': () => ({ ...order, status: 'PAID' }),
    'GET orders/o-1/invoice': () => ({
      id: 'i-1', orderId: 'o-1', invoiceNumber: 'INV-1', documentFileId: 'f-1', issuedAt: '2027-01-01T00:00:00.000Z',
    }),
  });
  expect(await screen.findByRole('link', { name: 'Download invoice PDF' })).toHaveAttribute(
    'href',
    '/api/proxy/orders/o-1/invoice/download',
  );
});
