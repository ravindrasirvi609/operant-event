import { expect, it } from 'vitest';
import { readCompany } from './company';

const complete = { LEGAL_NAME: 'Example Ltd', LEGAL_ADDRESS: '1 Street, Pune', LEGAL_EMAIL: 'legal@example.com' };

it('reads who runs the website', () => {
  expect(readCompany(complete)).toEqual({
    name: 'Example Ltd',
    address: '1 Street, Pune',
    email: 'legal@example.com',
  });
});

it.each(Object.keys(complete))('counts as not filled in without %s', (name) => {
  expect(readCompany({ ...complete, [name]: ' ' })).toBeNull();
});
