import { expect, it } from 'vitest';
import { ApiError } from './backend';
import { errorMessage } from './error-message';

it.each([
  ['the reason the API gives', new ApiError(409, 'This name is taken.'), 'This name is taken.'],
  ['plain words when something is not allowed', new ApiError(403, 'abstract.read'), "You don't have permission to do this."],
  ['the fallback when the server cannot be reached', new TypeError('Failed to fetch'), 'Not saved.'],
])('shows %s', (_, error, message) => {
  expect(errorMessage(error, 'Not saved.')).toBe(message);
});
