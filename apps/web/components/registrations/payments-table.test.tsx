import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderWithApi } from '@/test/render-with-api';
import { PaymentsTable } from './payments-table';

const payment = { id: 'p-1', provider: 'MANUAL', status: 'PENDING', reference: 'UPI-77', proofFileId: 'f-1' };
const order = (overrides: object) => ({
  id: 'o-1', orderNumber: 'ORD-1', status: 'PENDING', total: '1500', currency: 'INR', payments: [], ...overrides,
});
const permissions = { 'GET conferences/c-1/my-permissions': () => ['payment.manage', 'payment.refund'] };
const rowOf = async (number: string) => (await screen.findByRole('cell', { name: number })).closest('tr')!;

describe('PaymentsTable', () => {
  it('puts claims first and confirms one in a single step', async () => {
    let orders = [order({ id: 'o-2', orderNumber: 'ORD-2' }), order({ payments: [payment] })];
    const calls = renderWithApi(<PaymentsTable conferenceId="c-1" />, {
      ...permissions,
      'GET conferences/c-1/orders?status=PENDING': () => orders,
      'POST orders/o-1/approve-payment': () => {
        orders = [orders[0]];
      },
    });
    const claimed = await rowOf('ORD-1');
    expect(screen.getAllByRole('row').indexOf(claimed)).toBe(1);
    expect(within(claimed).getByText(/UPI-77/)).toBeInTheDocument();
    expect(within(claimed).getByRole('link', { name: /view proof/i })).toHaveAttribute(
      'href',
      '/api/proxy/orders/o-1/payments/p-1/proof',
    );
    await userEvent.click(within(claimed).getByRole('button', { name: 'Confirm payment' }));
    await waitFor(() => expect(screen.queryByRole('cell', { name: 'ORD-1' })).not.toBeInTheDocument());
    expect(calls).toContain('POST orders/o-1/approve-payment');
  });

  it('asks first, and offers nothing to reject, when no payment was reported', async () => {
    const calls = renderWithApi(<PaymentsTable conferenceId="c-1" />, {
      ...permissions,
      'GET conferences/c-1/orders?status=PENDING': () => [order({})],
      'POST orders/o-1/approve-payment': () => null,
    });
    const row = await rowOf('ORD-1');
    expect(within(row).queryByRole('button', { name: 'Reject' })).not.toBeInTheDocument();
    await userEvent.click(within(row).getByRole('button', { name: 'Mark as paid' }));
    expect(calls).not.toContain('POST orders/o-1/approve-payment');
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Mark as paid' }));
    await waitFor(() => expect(calls).toContain('POST orders/o-1/approve-payment'));
  });

  it('offers refunds only to people who may refund', async () => {
    renderWithApi(<PaymentsTable conferenceId="c-1" />, {
      'GET conferences/c-1/my-permissions': () => ['payment.manage'],
      'GET conferences/c-1/orders?status=PENDING': () => [order({ status: 'PAID' })],
    });
    const row = await rowOf('ORD-1');
    expect(within(row).queryByRole('button', { name: 'Refund' })).not.toBeInTheDocument();
  });

  it('shows who an order belongs to and finds it by name', async () => {
    const registration = (firstName: string, number: string) => ({
      registration: { registrationNumber: number, user: { firstName, lastName: 'Rao' } },
    });
    renderWithApi(<PaymentsTable conferenceId="c-1" />, {
      ...permissions,
      'GET conferences/c-1/orders?status=PENDING': () => [
        order(registration('Asha', 'REG-1')),
        order({ id: 'o-2', orderNumber: 'ORD-2', ...registration('Vikram', 'REG-2') }),
      ],
    });
    expect(within(await rowOf('ORD-1')).getByText('Asha Rao')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Search orders'), 'vikram rao');
    expect(screen.queryByRole('cell', { name: 'ORD-1' })).not.toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'ORD-2' })).toBeInTheDocument();
  });
});
