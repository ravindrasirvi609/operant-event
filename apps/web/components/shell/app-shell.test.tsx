import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useActiveOrgStore } from '@/lib/org/active-org.store';
import { renderWithApi } from '@/test/render-with-api';
import { AppShell } from './app-shell';

let pathname = '/';
const push = vi.fn();
vi.mock('next/navigation', () => ({
  usePathname: () => pathname,
  useRouter: () => ({ push, refresh: vi.fn() }),
}));

const user = { id: 'u-1', email: 'asha@example.com', firstName: 'Asha', lastName: 'Rao', isSuperAdmin: false, isReviewer: false };
const base = {
  'GET auth/me': () => user,
  'GET organizations/me': () => [{ id: 'o-1', name: 'Science Society' }],
  'GET organizations/invitations': () => [],
  'GET notifications/my': () => [],
  'GET conferences': () => [{ id: 'c-1', name: 'Annual Meeting' }],
};
const conference = { ...base, 'GET conferences/c-1': () => ({ id: 'c-1', name: 'Annual Meeting', status: 'OPEN' }) };
const mainNav = () => screen.getByRole('navigation', { name: 'Main' });
const linkNames = () => within(mainNav()).getAllByRole('link').map((link) => link.textContent);

describe('the organizer shell', () => {
  beforeEach(() => {
    pathname = '/';
    push.mockClear();
    useActiveOrgStore.setState({ activeOrgId: 'o-1' });
    document.cookie = 'op_active_org=; max-age=0; path=/';
  });

  it('links only to conference pages the member may use', async () => {
    pathname = '/conferences/c-1';
    renderWithApi(<AppShell>page</AppShell>, {
      ...conference,
      'GET conferences/c-1/my-permissions': () => ['conference.read', 'abstract.read', 'decision.record'],
    });
    await waitFor(() => expect(linkNames()).toEqual(['All conferences', 'Overview', 'Abstracts']));
  });

  it('stays usable when permissions cannot be loaded', async () => {
    pathname = '/conferences/c-1';
    renderWithApi(<AppShell>page</AppShell>, conference);
    await waitFor(() => expect(linkNames()).toContain('Payments'));
  });

  it('offers no organization links to someone without an organization', async () => {
    useActiveOrgStore.setState({ activeOrgId: null });
    renderWithApi(<AppShell>page</AppShell>, { ...base, 'GET organizations/me': () => [] });
    await screen.findByText('Asha Rao');
    expect(linkNames()).toEqual(['Conferences']);
  });

  it('opens a page from quick search with the keyboard', async () => {
    renderWithApi(<AppShell>page</AppShell>, base);
    await screen.findByText('Asha Rao');
    await userEvent.keyboard('{Control>}k{/Control}');
    await userEvent.type(await screen.findByPlaceholderText(/search pages/i), 'annual');
    await screen.findByRole('option', { name: 'Annual Meeting' });
    await userEvent.keyboard('{Enter}');
    expect(push).toHaveBeenCalledWith('/conferences/c-1');
  });
});
