import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useActiveOrgStore } from '@/lib/org/active-org.store';
import { renderWithApi } from '@/test/render-with-api';
import { MembersInvitePanel } from './members-invite-panel';
import { MembersList } from './members-list';

const roles = [
  { id: 'r-owner', name: 'Organization Owner', limit: 'NONE' },
  { id: 'r-finance', name: 'Finance Manager', limit: 'EVENT' },
  { id: 'r-chair', name: 'Track Chair', limit: 'TRACK' },
];
const conferences = [
  { id: 'c-1', name: 'APTICON 2027' },
  { id: 'c-2', name: 'Winter School' },
];
const member = {
  id: 'm-1',
  userId: 'u-1',
  status: 'ACTIVE',
  user: { firstName: 'Asha', lastName: 'Rao', email: 'asha@example.com' },
  roles: [
    {
      role: roles[2],
      scopes: [{ conference: conferences[0], track: { id: 't-1', name: 'Cardiology' } }],
    },
  ],
};
const routes = {
  'GET organizations/o-1/roles': () => roles,
  'GET organizations/o-1/members': () => [member],
  'GET conferences': () => conferences,
  'GET conferences/c-1/tracks': () => [
    { id: 't-1', name: 'Cardiology' },
    { id: 't-2', name: 'Neurology' },
  ],
};

/** The body of the last request to `path`. */
function sentTo(path: string) {
  const call = vi.mocked(fetch).mock.calls.findLast(([url]) => String(url).endsWith(path));
  return JSON.parse(String(call?.[1]?.body)) as unknown;
}

describe('choosing where a role counts', () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
    useActiveOrgStore.setState({ activeOrgId: 'o-1' });
  });

  async function fillInvite() {
    const calls = renderWithApi(<MembersInvitePanel organizationId="o-1" />, {
      ...routes,
      'POST organizations/o-1/members': () => ({ id: 'm-2' }),
    });
    vi.stubGlobal('fetch', vi.fn(fetch));
    await userEvent.type(screen.getByLabelText('First name'), 'Asha');
    await userEvent.type(screen.getByLabelText('Last name'), 'Rao');
    await userEvent.type(screen.getByLabelText('Email'), 'asha@example.com');
    await screen.findByLabelText('Finance Manager');
    return calls;
  }
  const send = () => userEvent.click(screen.getByRole('button', { name: /send invitation/i }));

  it('invites for the whole organization unless told otherwise', async () => {
    await fillInvite();
    await userEvent.click(screen.getByLabelText('Finance Manager'));
    await send();
    await screen.findByText(/invitation sent/i);
    expect(sentTo('organizations/o-1/members')).toMatchObject({ roles: [{ roleId: 'r-finance' }] });
  });

  it('invites for one event, and never for everything by accident', async () => {
    const calls = await fillInvite();
    await userEvent.click(screen.getByLabelText('Finance Manager'));
    await userEvent.selectOptions(screen.getByLabelText('Finance Manager: where'), 'Only chosen events');

    await send();
    expect(await screen.findByRole('alert')).toHaveTextContent(/choose at least one event/i);
    expect(calls).not.toContain('POST organizations/o-1/members');

    await userEvent.click(await screen.findByLabelText('APTICON 2027'));
    await send();
    await screen.findByText(/invitation sent/i);
    expect(sentTo('organizations/o-1/members')).toMatchObject({
      roles: [{ roleId: 'r-finance', conferenceId: 'c-1' }],
    });
  });

  it('offers limits only where they are possible', async () => {
    await fillInvite();
    await userEvent.click(screen.getByLabelText('Organization Owner'));
    expect(screen.queryByLabelText('Organization Owner: where')).not.toBeInTheDocument();

    await userEvent.click(screen.getByLabelText('Finance Manager'));
    await userEvent.selectOptions(screen.getByLabelText('Finance Manager: where'), 'Only chosen events');
    await userEvent.click(await screen.findByLabelText('APTICON 2027'));
    expect(screen.queryByLabelText('APTICON 2027: tracks')).not.toBeInTheDocument();
  });

  it("shows a member's limits and changes the track", async () => {
    renderWithApi(<MembersList organizationId="o-1" />, {
      ...routes,
      'PATCH organizations/o-1/members/m-1': () => null,
    });
    vi.stubGlobal('fetch', vi.fn(fetch));
    const row = (await screen.findByText('asha@example.com')).closest('tr')!;
    expect(within(row).getByText('Track Chair (APTICON 2027: Cardiology)')).toBeInTheDocument();

    await userEvent.click(within(row).getByRole('button', { name: /edit roles/i }));
    expect(await screen.findByLabelText('Cardiology')).toBeChecked();
    await userEvent.click(screen.getByLabelText('Neurology'));
    await userEvent.click(screen.getByLabelText('Cardiology'));
    await userEvent.click(screen.getByRole('button', { name: /save roles/i }));

    await waitFor(() =>
      expect(sentTo('members/m-1')).toEqual({
        roles: [{ roleId: 'r-chair', conferenceId: 'c-1', trackId: 't-2' }],
      }),
    );
  });
});
