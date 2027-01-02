import { stringify } from 'csv-stringify/sync';
import { parse } from 'csv-parse/sync';

/** A real CSV library handles quoting/escaping correctly (embedded commas, quotes, newlines) — hand-rolling this is an easy source of subtle bugs. */
export function toCsv(rows: Record<string, unknown>[]): string {
  if (rows.length === 0) {
    return '';
  }
  return stringify(rows, {
    header: true,
    // Excel needs the mark to show names in Hindi and other scripts.
    bom: true,
    // Titles and names come from anybody: a cell must never run as a formula.
    escape_formulas: true,
  });
}

export function fromCsv(csv: string): Record<string, string>[] {
  // Excel starts a CSV file with an invisible mark that would end up in the first column's name.
  return parse(csv, {
    bom: true,
    columns: true,
    skip_empty_lines: true,
    trim: true,
  });
}
