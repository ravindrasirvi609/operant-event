import type { AuthorInput, FormField } from '@/api/types';
import { fromDateOnly } from './date-only';
import { isEmail, type Errors } from './form';

/** What is typed into the form, before it is turned into what the API stores. */
export type Answer = string | boolean | string[] | undefined;
export type Answers = Record<string, Answer>;

/** One author as typed. */
export interface AuthorDraft {
  firstName: string;
  lastName: string;
  email: string;
  institution: string;
  isPresenting: boolean;
  isCorresponding: boolean;
}

export const newAuthor = (first: boolean): AuthorDraft => ({
  firstName: '',
  lastName: '',
  email: '',
  institution: '',
  isPresenting: first,
  isCorresponding: first,
});

/** Saved answers as the form shows them. Answers to questions that were removed are left out. */
export function toAnswers(fields: FormField[], saved: Record<string, unknown> | null): Answers {
  const answers: Answers = {};
  for (const { fieldKey } of fields) {
    const value = saved?.[fieldKey];
    if (typeof value === 'number') {
      answers[fieldKey] = String(value);
    } else if (typeof value === 'string' || typeof value === 'boolean') {
      answers[fieldKey] = value;
    } else if (Array.isArray(value)) {
      answers[fieldKey] = value.map(String);
    }
  }
  return answers;
}

const isEmpty = (answer: Answer) =>
  answer === undefined ||
  (typeof answer === 'string' && !answer.trim()) ||
  (Array.isArray(answer) && answer.length === 0);

/** Typed answers as the API stores them, without the empty ones. */
export function toFormData(fields: FormField[], answers: Answers): Record<string, unknown> {
  const formData: Record<string, unknown> = {};
  for (const { fieldKey, fieldType } of fields) {
    const answer = answers[fieldKey];
    if (fieldType === 'AUTHOR_BLOCK' || isEmpty(answer)) {
      continue;
    }
    formData[fieldKey] =
      fieldType === 'NUMBER' ? Number(answer) : typeof answer === 'string' ? answer.trim() : answer;
  }
  return formData;
}

function isWebAddress(text: string) {
  try {
    return /^https?:$/.test(new URL(text).protocol);
  } catch {
    return false;
  }
}

/**
 * Checks the answers as the API does (abstract-form-validator.ts).
 * A draft may leave questions open, but what is there has to be right.
 */
export function checkAnswers(fields: FormField[], answers: Answers, submitting: boolean): Errors<string> {
  const errors: Errors<string> = {};
  for (const { fieldKey, fieldType, isRequired } of fields) {
    const answer = answers[fieldKey];
    if (fieldType === 'AUTHOR_BLOCK') {
      continue;
    }
    if (isEmpty(answer)) {
      if (isRequired && submitting) {
        errors[fieldKey] = fieldType === 'FILE' ? 'Attach a PDF.' : 'Answer this question.';
      }
    } else if (typeof answer === 'string') {
      const text = answer.trim();
      if (fieldType === 'NUMBER' && !Number.isFinite(Number(text))) {
        errors[fieldKey] = 'Enter a number.';
      } else if (fieldType === 'DATE' && !fromDateOnly(text)) {
        errors[fieldKey] = 'Enter a date.';
      } else if (fieldType === 'URL' && !isWebAddress(text)) {
        errors[fieldKey] = 'Enter a full address, starting with https://';
      }
    }
  }
  return errors;
}

const isUntouched = ({ firstName, lastName, email, institution }: AuthorDraft) =>
  ![firstName, lastName, email, institution].some((text) => text.trim());

/** Authors as the API takes them, without blocks nothing was typed into. */
export const toAuthors = (authors: AuthorDraft[]): AuthorInput[] =>
  authors
    .filter((author) => !isUntouched(author))
    .map(({ firstName, lastName, email, institution, isPresenting, isCorresponding }) => ({
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      email: email.trim() || undefined,
      institution: institution.trim() || undefined,
      isPresenting,
      isCorresponding,
    }));

/** The first thing wrong with the authors, in words that say whose. */
export function checkAuthors(authors: AuthorDraft[], required: boolean): string | undefined {
  const filled = authors.filter((author) => !isUntouched(author));
  if (filled.length === 0) {
    return required ? 'Add at least one author.' : undefined;
  }
  for (const author of filled) {
    const position = authors.indexOf(author) + 1;
    if (!author.firstName.trim() || !author.lastName.trim()) {
      return `Enter the first and last name of author ${position}.`;
    }
    if (author.email.trim() && !isEmail(author.email.trim())) {
      return `Check the email address of author ${position}.`;
    }
  }
  return filled.some(({ isPresenting }) => isPresenting) ? undefined : 'Choose who presents.';
}
