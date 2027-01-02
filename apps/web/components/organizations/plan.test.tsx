import { readFileSync } from 'node:fs';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { hasEnded, PLAN_LIMITS, PLANS } from '@/lib/organizations/plan';
import { renderWithApi } from '@/test/render-with-api';
import { ChangePlanDialog } from './change-plan-dialog';
import { PlanOverview } from './plan-overview';

const settings = {
  plan: 'STARTER' as const,
  planExpiresAt: '2027-03-31T00:00:00.000Z',
  maxActiveEvents: null,
  maxRegistrationsPerEvent: null,
  maxMembers: 20,
};

it('shows how much of the plan is used', async () => {
  renderWithApi(<PlanOverview organizationId="o-1" />, {
    'GET organizations/o-1/plan': () => ({
      ...settings,
      isExpired: false,
      limits: { activeEvents: 5, registrationsPerEvent: null, members: 20 },
      usage: { activeEvents: 5, registrationsPerEvent: 1200, members: 4 },
    }),
  });
  expect(await screen.findByText('Starter')).toBeInTheDocument();
  expect(screen.getByText('valid until 31 Mar 2027')).toBeInTheDocument();
  expect(screen.getByText('5 of 5')).toHaveTextContent('(full)');
  expect(screen.getByText('1,200, no limit')).toBeInTheDocument();
  expect(screen.getByText('4 of 20')).not.toHaveTextContent('(full)');
});

it('saves a plan, with empty limits left to the plan', async () => {
  const sent = vi.fn();
  const onClose = vi.fn();
  renderWithApi(<ChangePlanDialog organization={{ ...settings, id: 'o-1', name: 'APTI' }} onClose={onClose} />, {
    'PATCH organizations/o-1/plan': sent,
  });
  await userEvent.clear(await screen.findByLabelText('Team members'));
  await userEvent.type(screen.getByLabelText('Published events at a time'), '8');
  await userEvent.click(screen.getByRole('button', { name: 'Save plan' }));

  await vi.waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(sent).toHaveBeenCalledWith({
    plan: 'STARTER',
    planExpiresAt: '2027-03-31',
    maxActiveEvents: 8,
    maxRegistrationsPerEvent: null,
    maxMembers: null,
  });
});

it('counts the last day of a plan as a whole', () => {
  expect(hasEnded(settings.planExpiresAt, new Date('2027-03-31T23:59:00Z'))).toBe(false);
  expect(hasEnded(settings.planExpiresAt, new Date('2027-04-01T00:00:00Z'))).toBe(true);
  expect(hasEnded(null)).toBe(false);
});

it('shows the same limits as the API uses', () => {
  const source = readFileSync('../../packages/database/src/plan-limits.ts', 'utf8');
  for (const plan of PLANS) {
    const { activeEvents, registrationsPerEvent, members } = PLAN_LIMITS[plan];
    expect(source).toContain(
      `${plan}: { activeEvents: ${activeEvents}, registrationsPerEvent: ${registrationsPerEvent}, members: ${members} }`,
    );
  }
});
