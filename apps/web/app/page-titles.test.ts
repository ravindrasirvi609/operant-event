import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const source = (file: string) => (existsSync(file) ? readFileSync(file, 'utf8') : '');
const pages = readdirSync('app', { recursive: true, encoding: 'utf8' })
  .filter((file) => path.basename(file) === 'page.tsx')
  .map((file) => path.join('app', file));

describe('page titles', () => {
  it('finds the pages', () => {
    expect(pages.length).toBeGreaterThan(50);
  });

  it.each(pages)('%s has a title of its own', (page) => {
    const layout = source(path.join(path.dirname(page), 'layout.tsx'));
    const names = /export (const metadata\b|async function generateMetadata\b)/;
    expect(names.test(source(page)) || layout.includes('layoutTitle(')).toBe(true);
  });
});
