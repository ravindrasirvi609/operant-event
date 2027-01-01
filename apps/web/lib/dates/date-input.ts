/** Conversions between <input type="date"> values and stored timestamps, in the user's own time zone. */

function toIso(value: string | undefined, time: string): string | undefined {
  if (!value) {
    return undefined;
  }
  const date = new Date(`${value}T${time}`);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

export function startOfDayIso(value?: string): string | undefined {
  return toIso(value, '00:00:00');
}

/** The last moment of the day, so something that ends on a date includes that date. */
export function endOfDayIso(value?: string): string | undefined {
  return toIso(value, '23:59:59.999');
}

/** Not `iso.slice(0, 10)`: that is the UTC date, a day early for midnight in India. */
export function toDateInputValue(iso: string | null | undefined): string {
  const date = new Date(iso ?? '');
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}
