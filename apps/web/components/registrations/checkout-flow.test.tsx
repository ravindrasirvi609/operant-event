import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import type { Payment } from '@/lib/registrations/types';
import { renderWithApi } from '@/test/render-with-api';
import { CheckoutFlow } from './checkout-flow';

const registration = { id: 'r-1', registrationNumber: 'REG-7', status: 'PENDING', totalAmount: 500, currency: 'INR' };
const order = { id: 'o-1', orderNumber: 'ORD-1', registrationId: 'r-1', currency: 'INR', status: 'PENDING' };
const payment: Partial<Payment> = { id: 'p-1', provider: 'MANUAL', status: 'PENDING', reference: 'UTR-1' };
const manual = (...payments: Partial<Payment>[]) => ({
  order: { ...order, payments },
  paymentMode: 'MANUAL',
  manualPaymentInstructions: 'Transfer to account 42.',
});

it('remembers the payment details that were sent', async () => {
  let existing = manual();
  const sendProof = vi.fn(() => {
    existing = manual(payment);
    return payment;
  });
  renderWithApi(<CheckoutFlow registrationId="r-1" />, {
    'GET registrations/r-1': () => registration,
    'GET registrations/r-1/orders': () => existing,
    'POST orders/o-1/payment-proof': sendProof,
  });
  await userEvent.type(await screen.findByLabelText(/reference/i), 'UTR-1');
  await userEvent.click(screen.getByRole('button', { name: 'Submit payment proof' }));
  expect(await screen.findByText('Payment proof submitted')).toBeInTheDocument();
  expect(sendProof).toHaveBeenCalledWith({ reference: 'UTR-1' });
});

it('shows what was sent before, and lets it be changed', async () => {
  renderWithApi(<CheckoutFlow registrationId="r-1" />, {
    'GET registrations/r-1': () => registration,
    'GET registrations/r-1/orders': () => manual(payment),
  });
  expect(await screen.findByText('Payment proof submitted')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Change what you sent' }));
  expect(screen.getByLabelText(/reference/i)).toHaveValue('UTR-1');
});

it('says why the organizer turned a payment down', async () => {
  renderWithApi(<CheckoutFlow registrationId="r-1" />, {
    'GET registrations/r-1': () => registration,
    'GET registrations/r-1/orders': () => manual({ ...payment, status: 'FAILED', rejectionReason: 'No such transfer' }),
  });
  expect(await screen.findByText(/could not confirm your last payment: No such transfer/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Submit payment proof' })).toBeInTheDocument();
});

it('opens a new payment page for an online order that is not paid yet', async () => {
  renderWithApi(<CheckoutFlow registrationId="r-1" />, {
    'GET registrations/r-1': () => registration,
    'GET registrations/r-1/orders': () => ({ order: { ...order, payments: [] }, paymentMode: 'GATEWAY' }),
    'POST registrations/r-1/orders': () => ({ order, checkoutUrl: 'https://pay.example/1' }),
  });
  await userEvent.click(await screen.findByRole('button', { name: 'Continue to payment' }));
  expect(await screen.findByRole('link', { name: 'Continue to payment' })).toHaveAttribute('href', 'https://pay.example/1');
});

it.each(['CONFIRMED', 'CHECKED_IN'])('asks for nothing once the registration is %s', async (status) => {
  renderWithApi(<CheckoutFlow registrationId="r-1" />, {
    'GET registrations/r-1': () => ({ ...registration, status }),
    'GET registrations/r-1/orders': () => null,
  });
  expect(await screen.findByRole('link', { name: /QR code/ })).toHaveAttribute('href', '/registrations/r-1');
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});
