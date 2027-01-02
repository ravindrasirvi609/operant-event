export interface Money {
  currency: string;
  amount: number;
}

/** "₹1,500.00". Amounts arrive as decimal strings; an unknown currency code falls back to plain text. */
export function formatMoney(amount: number | string, currency: string): string {
  try {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency }).format(Number(amount));
  } catch {
    return `${currency} ${amount}`;
  }
}

/** "₹1,500.00 + $20.00": amounts in different currencies do not add up. */
export const formatAmounts = (amounts: Money[]): string =>
  amounts.map(({ amount, currency }) => formatMoney(amount, currency)).join(' + ') || '0';
