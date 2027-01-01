import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { AbstractContentField } from '@/lib/abstracts/types';
import { AbstractContent } from './abstract-content';

const fields: AbstractContentField[] = [
  { key: 'summary', label: 'Summary', type: 'LONG_TEXT', value: 'What we found' },
  { key: 'topics', label: 'Topics', type: 'MULTI_SELECT', value: ['A', 'B'] },
  { key: 'ethics', label: 'Ethics approval', type: 'CHECKBOX', value: false },
  { key: 'site', label: 'Website', type: 'URL', value: 'javascript:alert(1)' },
  { key: 'paper', label: 'Full paper', type: 'FILE', value: null },
];

describe('AbstractContent', () => {
  it('shows every answer readably', () => {
    render(<AbstractContent content={{ track: { id: 't', name: 'Pharma' }, fields: fields }} filesPath="review-assignments/a-1/abstract/files" />);
    expect(screen.getByText('What we found')).toBeInTheDocument();
    expect(screen.getByText('A, B')).toBeInTheDocument();
    expect(screen.getByText('No')).toBeInTheDocument();
    expect(screen.getByText('Pharma')).toBeInTheDocument();
  });

  it('downloads files by field and never links to an unsafe address an author typed', () => {
    render(<AbstractContent content={{ track: null, fields: fields }} filesPath="review-assignments/a-1/abstract/files" />);
    expect(screen.getAllByRole('link')).toHaveLength(1);
    expect(screen.getByRole('link', { name: /full paper/i })).toHaveAttribute(
      'href',
      '/api/proxy/review-assignments/a-1/abstract/files/paper',
    );
  });

  it('shows authors only when they were sent', () => {
    const author = { id: '1', firstName: 'Asha', lastName: 'Rao', institution: 'AIIMS', isCorresponding: true, isPresenting: false };
    const { unmount } = render(<AbstractContent content={{ track: null, fields: [] }} filesPath="x" />);
    expect(screen.queryByText('Authors')).not.toBeInTheDocument();
    expect(screen.getByText(/no content/i)).toBeInTheDocument();
    unmount();
    render(<AbstractContent content={{ track: null, fields: [], authors: [author] }} filesPath="x" />);
    expect(screen.getByText(/Asha Rao/)).toBeInTheDocument();
  });
});
