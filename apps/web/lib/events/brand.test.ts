import { describe, expect, it } from 'vitest';
import { brandStyle, externalHref } from './brand';

describe('brandStyle', () => {
  it('keeps text readable on any brand colour', () => {
    expect(brandStyle('#ffee00')).toEqual({ backgroundColor: '#ffee00', color: '#000000' });
    expect(brandStyle('#0a2540')).toEqual({ backgroundColor: '#0a2540', color: '#ffffff' });
  });

  it('leaves the default look without a colour', () => {
    expect(brandStyle(null)).toBeUndefined();
  });
});

describe('externalHref', () => {
  it('adds the missing scheme and refuses others', () => {
    expect(externalHref('example.com')).toBe('https://example.com');
    expect(externalHref('http://example.com')).toBe('http://example.com');
    expect(externalHref('javascript:alert(1)')).toBe('https://javascript:alert(1)');
  });
});
