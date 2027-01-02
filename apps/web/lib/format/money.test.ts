import { expect, it } from 'vitest';
import { formatMoney } from './money';

it('formats amounts sent as text', () => {
  expect(formatMoney('1500', 'INR')).toBe('₹1,500.00');
});

it('falls back to the code when the currency is not valid', () => {
  expect(formatMoney('10', 'Rupees')).toBe('Rupees 10');
});
