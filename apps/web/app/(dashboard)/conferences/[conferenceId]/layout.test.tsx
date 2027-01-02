import { screen } from '@testing-library/react';
import { act, Suspense } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithApi } from '@/test/render-with-api';
import ConferenceLayout from './layout';

let pathname = '';
vi.mock('next/navigation', () => ({ usePathname: () => pathname }));

async function renderLayout(status = 'OPEN') {
  await act(async () => {
    renderWithApi(
      <Suspense>
        <ConferenceLayout params={Promise.resolve({ conferenceId: 'c-1' })}>
          <input aria-label="Title" />
        </ConferenceLayout>
      </Suspense>,
      { 'GET conferences/c-1': () => ({ id: 'c-1', name: 'Annual Meeting', status }) },
    );
  });
}

describe('the conference layout', () => {
  beforeEach(() => {
    pathname = '/conferences/c-1/tracks';
  });

  it('mounts the page once, under its heading', async () => {
    await renderLayout();
    expect(await screen.findAllByLabelText('Title')).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1, name: 'Tracks' })).toBeInTheDocument();
  });

  it('leaves the heading to pages that show one item', async () => {
    pathname = '/conferences/c-1/abstracts/a-1';
    await renderLayout();
    await screen.findByLabelText('Title');
    expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument();
  });

  it('says when participants cannot see the conference yet', async () => {
    await renderLayout('DRAFT');
    expect(await screen.findByText(/participants can.t see this conference yet/i)).toBeInTheDocument();
  });
});
