import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithApi } from '@/test/render-with-api';
import { ConferenceOverview } from './conference-overview';

const conference = {
  id: 'c-1', organizationId: 'o-1', name: 'Annual Meeting', slug: 'annual', status: 'REGISTRATION',
  startDate: '2027-03-04T00:00:00.000Z', endDate: '2027-03-06T00:00:00.000Z', timezone: 'Asia/Kolkata',
  venueName: 'City Hall', city: 'Pune', country: 'India',
};
const routes = {
  'GET conferences/c-1': () => conference,
  'GET organizations/me': () => [{ id: 'o-1', slug: 'society', name: 'Society' }],
};

describe('ConferenceOverview', () => {
  it('shows figures and what needs attention', async () => {
    renderWithApi(<ConferenceOverview conferenceId="c-1" />, {
      ...routes,
      'GET conferences/c-1/my-permissions': () => ['conference.update', 'report.view', 'payment.manage', 'abstract.read', 'review_assignment.manage'],
      'GET conferences/c-1/reports/conference-overview': () => ({
        totalAbstracts: 42, totalRegistrations: 1310, revenue: [{ currency: 'INR', amount: 5000 }], totalCheckins: 0, totalCertificatesIssued: 0,
      }),
      'GET conferences/c-1/reports/abstracts': () => ({ byStatus: { SUBMITTED: 7 } }),
      'GET conferences/c-1/review-assignments/dashboard': () => ({ assigned: 9, completed: 4, overdue: 2 }),
      'GET conferences/c-1/orders?status=PENDING': () => [
        { id: 'a', payments: [{ provider: 'MANUAL', proofFileId: 'f-1', reference: null, status: 'PENDING' }] },
        { id: 'b', payments: [{ provider: 'MANUAL', proofFileId: 'f-2', reference: null, status: 'FAILED' }] },
        { id: 'c', payments: [] },
      ],
    });
    expect(await screen.findByText('1,310')).toBeInTheDocument();
    expect(screen.getByText('₹5,000.00')).toBeInTheDocument();
    expect(await screen.findByText('1 payment to verify')).toBeInTheDocument();
    expect(await screen.findByText('7 abstracts awaiting a decision')).toBeInTheDocument();
    expect(await screen.findByText('2 overdue reviews')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /public page/i })).toHaveAttribute('href', '/events/society/annual');
  });

  it('asks for nothing the member may not see, and shows no errors', async () => {
    const calls = renderWithApi(<ConferenceOverview conferenceId="c-1" />, {
      ...routes,
      // Review counts also need abstract.read, so they must not be requested.
      'GET conferences/c-1/my-permissions': () => ['conference.read', 'review_assignment.manage'],
    });
    expect(await screen.findByRole('heading', { name: 'Annual Meeting' })).toBeInTheDocument();
    await waitFor(() => expect(calls).toContain('GET conferences/c-1/my-permissions'));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(calls.filter((call) => /reports|orders|review-assignments/.test(call))).toEqual([]);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByText('Needs attention')).not.toBeInTheDocument();
  });
});
