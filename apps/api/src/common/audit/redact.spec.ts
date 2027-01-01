import { redact } from './redact';

describe('redact', () => {
  it('hides secrets at any depth and keeps the rest', () => {
    expect(
      redact({
        name: 'A',
        password: 'x',
        nested: [{ apiToken: 'y', size: 2 }],
      }),
    ).toEqual({
      name: 'A',
      password: '[hidden]',
      nested: [{ apiToken: '[hidden]', size: 2 }],
    });
  });

  it('shortens long text', () => {
    const { text } = redact({ text: 'a'.repeat(5000) }) as { text: string };
    expect(text.length).toBeLessThan(600);
  });
});
