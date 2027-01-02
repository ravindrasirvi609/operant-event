import { fromCsv, toCsv } from './csv';

describe('toCsv', () => {
  it('returns an empty string for an empty row set, not a header-only CSV', () => {
    expect(toCsv([])).toBe('');
  });

  it('writes a header row and correctly escapes a value containing a comma', () => {
    const csv = toCsv([{ name: 'Doe, Jane', amount: 100 }]);

    expect(csv).toBe('\uFEFFname,amount\n"Doe, Jane",100\n');
  });

  it('never writes a cell that a spreadsheet would run as a formula', () => {
    expect(toCsv([{ title: '=HYPERLINK("http://example.com")' }])).toContain(`'=HYPERLINK`);
  });
});

describe('fromCsv', () => {
  it('reads a file saved by Excel, which starts with an invisible mark', () => {
    expect(fromCsv('\uFEFFemail,name\na@example.com,Ana\n')).toEqual([
      { email: 'a@example.com', name: 'Ana' },
    ]);
  });

  it('round-trips what toCsv wrote, including the escaped comma', () => {
    const csv = toCsv([{ name: 'Doe, Jane', amount: '100' }]);

    expect(fromCsv(csv)).toEqual([{ name: 'Doe, Jane', amount: '100' }]);
  });
});
