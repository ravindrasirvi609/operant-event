import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useActiveOrgStore } from '@/lib/org/active-org.store';
import { renderWithApi } from '@/test/render-with-api';
import { AssignmentBoard } from './assignment-board';

const reviewer = (id: string, firstName: string, status = 'ACTIVE') => ({
  id, status, userId: id, organizationId: 'o-1', profile: null,
  user: { id, firstName, lastName: 'Rao', email: `${id}@example.com` },
});
const routes = {
  'GET conferences/c-1/review-assignments/dashboard': () => ({ assigned: 4, completed: 1, overdue: 0 }),
  'GET conferences/c-1/abstracts': () => [
    { id: 'a-1', title: 'Sleep study', submissionNumber: 'ABS-1', status: 'SUBMITTED' },
    { id: 'a-2', title: 'Unfinished', submissionNumber: null, status: 'DRAFT' },
  ],
  'GET conferences/c-1/reviewers': () => [reviewer('r-1', 'Asha'), reviewer('r-2', 'Vikram'), reviewer('r-3', 'Former', 'INACTIVE')],
  'GET conferences/c-1/abstracts/a-1/reviews': () => [{ id: 'x', reviewerId: 'r-1', status: 'PENDING', review: null }],
  'GET conferences/c-1/reviewers/r-2/conflict-check?abstractId=a-1': () => ({ hasConflict: false, reasons: [] }),
};
const choose = async (field: string, option: RegExp) => {
  await userEvent.click(screen.getByRole('combobox', { name: field }));
  await userEvent.click(await screen.findByRole('option', { name: option }));
};

describe('AssignmentBoard', () => {
  beforeEach(() => useActiveOrgStore.setState({ activeOrgId: 'o-1' }));

  it('assigns without sending a blank due date', async () => {
    const calls = renderWithApi(<AssignmentBoard conferenceId="c-1" initialAbstractId="a-1" />, {
      ...routes,
      'POST conferences/c-1/review-assignments': () => ({}),
    });
    const send = globalThis.fetch;
    const bodies: unknown[] = [];
    vi.stubGlobal('fetch', (url: string, init?: RequestInit) => {
      if (init?.method === 'POST') bodies.push(JSON.parse(String(init.body)));
      return send(url, init);
    });
    await waitFor(() => expect(calls).toContain('GET conferences/c-1/abstracts/a-1/reviews'));
    await choose('Reviewer', /Vikram/);
    await userEvent.click(screen.getByRole('button', { name: 'Assign reviewer' }));
    await waitFor(() => expect(bodies).toEqual([{ abstractId: 'a-1', reviewerId: 'r-2' }]));
  });

  it('offers only submitted abstracts and active reviewers not already on the abstract', async () => {
    renderWithApi(<AssignmentBoard conferenceId="c-1" initialAbstractId="a-1" />, routes);
    await userEvent.click(await screen.findByRole('combobox', { name: 'Reviewer' }));
    await waitFor(() =>
      expect(screen.getByRole('option', { name: /Asha.*already assigned/i })).toHaveAttribute('aria-disabled', 'true'),
    );
    expect(screen.queryByRole('option', { name: /Former/ })).not.toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    await userEvent.click(screen.getByRole('combobox', { name: 'Abstract' }));
    expect(await screen.findByRole('option', { name: /Sleep study/ })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /Unfinished/ })).not.toBeInTheDocument();
  });

  it('stops an assignment with a conflict and says why', async () => {
    renderWithApi(<AssignmentBoard conferenceId="c-1" initialAbstractId="a-1" />, {
      ...routes,
      'GET conferences/c-1/reviewers/r-2/conflict-check?abstractId=a-1': () => ({
        hasConflict: true,
        reasons: ['Reviewer is a co-author on this abstract.'],
      }),
    });
    await screen.findByRole('combobox', { name: 'Reviewer' });
    await choose('Reviewer', /Vikram/);
    expect(await screen.findByText('Reviewer is a co-author on this abstract.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Assign reviewer' })).toBeDisabled();
  });
});
