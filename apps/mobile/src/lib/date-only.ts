/** The phone's own day as YYYY-MM-DD. toISOString() would give yesterday east of Greenwich after midnight. */
export function toDateOnly(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Undefined for anything that is not a real day, such as 2027-02-30. */
export function fromDateOnly(value: string): Date | undefined {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) {
    return undefined;
  }
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return toDateOnly(date) === match[0] ? date : undefined;
}
