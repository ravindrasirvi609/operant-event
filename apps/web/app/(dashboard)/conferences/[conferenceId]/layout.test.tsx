import { screen, waitFor } from '@testing-library/react';
import { act, Suspense } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { renderWithApi } from '@/test/render-with-api';
import ConferenceLayout from './layout';

vi.mock('next/navigation', () => ({ usePathname: () => '/conferences/c-1' }));

describe('the conference menu', () => {
  it('links only to pages the member may use in this event', async () => {
    await act(async () => {
      renderWithApi(
        <Suspense>
          <ConferenceLayout params={Promise.resolve({ conferenceId: 'c-1' })}>page</ConferenceLayout>
        </Suspense>,
        {
          'GET conferences/c-1': () => ({ id: 'c-1', status: 'OPEN' }),
          'GET conferences/c-1/my-permissions': () => ['conference.read', 'abstract.read', 'decision.record'],
        },
      );
    });
    expect(await screen.findByRole('link', { name: 'Abstracts' })).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual(['Overview', 'Abstracts']),
    );
  });
});
