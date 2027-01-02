import { expect, it } from 'vitest';
import { formatAmounts, formatMoney } from './money';

it('formats amounts sent as text', () => {
  expect(formatMoney('1500', 'INR')).toBe('₹1,500.00');
});

it('falls back to the code when the currency is not valid', () => {
  expect(formatMoney('10', 'Rupees')).toBe('Rupees 10');
});

it('keeps currencies apart', () => {
  expect(formatAmounts([])).toBe('0');
  expect(
    formatAmounts([
      { currency: 'INR', amount: 1500 },
      { currency: 'USD', amount: 20 },
    ]),
  ).toBe('₹1,500.00 + $20.00');
});
