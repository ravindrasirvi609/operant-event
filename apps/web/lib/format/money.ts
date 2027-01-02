/** "₹1,500.00". Amounts arrive as decimal strings; an unknown currency code falls back to plain text. */
export function formatMoney(amount: number | string, currency: string): string {
  try {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency }).format(Number(amount));
  } catch {
    return `${currency} ${amount}`;
  }
}
