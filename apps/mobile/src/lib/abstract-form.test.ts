import type { FormField, FormFieldType } from '@/api/types';
import {
  checkAnswers,
  checkAuthors,
  newAuthor,
  toAnswers,
  toAuthors,
  toFormData,
  type AuthorDraft,
} from './abstract-form';

const field = (fieldKey: string, fieldType: FormFieldType, isRequired = false) =>
  ({ fieldKey, fieldType, isRequired, label: fieldKey }) as FormField;
const author = (changes: Partial<AuthorDraft>): AuthorDraft => ({
  ...newAuthor(false),
  firstName: 'Asha',
  lastName: 'Rao',
  ...changes,
});

describe('answers', () => {
  const fields = [
    field('background', 'LONG_TEXT', true),
    field('patients', 'NUMBER'),
    field('topics', 'MULTI_SELECT'),
    field('consent', 'CHECKBOX'),
    field('authors', 'AUTHOR_BLOCK', true),
  ];

  it('come back from the API as they were typed, without removed questions', () => {
    const saved = { background: 'Text', patients: 42, topics: ['A'], consent: false, removed: 'x' };
    const answers = toAnswers(fields, saved);
    expect(answers).toEqual({ background: 'Text', patients: '42', topics: ['A'], consent: false });
    const { removed: _, ...current } = saved;
    expect(toFormData(fields, answers)).toEqual(current);
  });

  it('leave out empty ones and never include authors', () => {
    expect(toFormData(fields, { background: '  ', patients: '', topics: [], authors: 'x' })).toEqual({});
  });

  it('may be missing in a draft but not when submitting', () => {
    expect(checkAnswers(fields, {}, false)).toEqual({});
    expect(checkAnswers(fields, {}, true)).toEqual({ background: 'Answer this question.' });
  });

  it.each([
    ['NUMBER', 'twelve', '12.5'],
    ['DATE', '2027-02-30', '2027-02-28'],
    ['URL', 'javascript:alert(1)', 'https://example.org/a'],
  ] as const)('of type %s have to be right', (type, wrong, right) => {
    expect(checkAnswers([field('x', type)], { x: wrong }, false).x).toBeDefined();
    expect(checkAnswers([field('x', type)], { x: right }, false).x).toBeUndefined();
  });
});

describe('authors', () => {
  it('ignores a block nobody filled in', () => {
    expect(toAuthors([author({ isPresenting: true }), newAuthor(false)])).toHaveLength(1);
  });

  it('says what is missing and whose it is', () => {
    expect(checkAuthors([newAuthor(true)], true)).toBe('Add at least one author.');
    expect(checkAuthors([newAuthor(true)], false)).toBeUndefined();
    expect(checkAuthors([author({ isPresenting: true }), author({ lastName: '' })], true)).toMatch(
      /author 2/,
    );
    expect(checkAuthors([author({ isPresenting: true, email: 'asha@' })], true)).toMatch(/email/);
    expect(checkAuthors([author({})], true)).toBe('Choose who presents.');
    expect(checkAuthors([author({ isPresenting: true })], true)).toBeUndefined();
  });
});
