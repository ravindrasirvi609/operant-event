import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useActiveOrgStore } from '@/lib/org/active-org.store';
import { renderWithApi } from '@/test/render-with-api';
import { ReviewerRoster } from './reviewer-roster';

const reviewers = [
  {
    id: 'r-1', status: 'ACTIVE', userId: 'u-1', organizationId: 'o-1',
    user: { id: 'u-1', firstName: 'Asha', lastName: 'Rao', email: 'asha@example.com' },
    profile: { institution: 'City College', designation: null, bio: null, expertise: ['Sleep'], keywords: [] },
  },
];

describe('ReviewerRoster', () => {
  beforeEach(() => useActiveOrgStore.setState({ activeOrgId: 'o-1' }));

  it('explains next to the email why someone could not be added', async () => {
    renderWithApi(<ReviewerRoster />, { 'GET reviewers': () => reviewers });
    await screen.findByText('Asha Rao');
    await userEvent.click(screen.getByRole('button', { name: 'Add reviewer' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('Email'), 'new@example.com');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add reviewer' }));
    expect(await within(dialog).findByText(/no account uses this email/i)).toBeInTheDocument();
  });

  it('saves a cleared field as empty', async () => {
    renderWithApi(<ReviewerRoster />, { 'GET reviewers': () => reviewers, 'PUT reviewers/r-1/profile': () => ({}) });
    const send = globalThis.fetch;
    const bodies: Record<string, unknown>[] = [];
    vi.stubGlobal('fetch', (url: string, init?: RequestInit) => {
      if (init?.method === 'PUT') bodies.push(JSON.parse(String(init.body)));
      return send(url, init);
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Edit Asha Rao' }));
    await userEvent.clear(await screen.findByLabelText('Institution'));
    await userEvent.click(screen.getByRole('button', { name: 'Save profile' }));
    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]).toMatchObject({ institution: '', expertise: ['Sleep'] });
  });
});
