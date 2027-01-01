import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderWithApi } from '@/test/render-with-api';
import { OrganizerAbstractsTable } from './organizer-abstracts-table';

const abstract = (id: string, overrides: object = {}) => ({
  id, title: `Title ${id}`, submissionNumber: `ABS-${id}`, submissionType: 'E_POSTER', status: 'SUBMITTED', trackId: null,
  submittedAt: '2027-01-01T10:00:00Z', ...overrides,
});
const routes = (abstracts: object[]) => ({
  'GET conferences/c-1/abstracts': () => abstracts,
  'GET conferences/c-1/tracks': () => [{ id: 't-1', name: 'Clinical' }],
});
const cells = () => screen.queryAllByRole('link', { name: /^Title/ }).map((link) => link.textContent);

describe('OrganizerAbstractsTable', () => {
  it('can open on the abstracts awaiting a decision', async () => {
    renderWithApi(
      <OrganizerAbstractsTable conferenceId="c-1" initialStatus="AWAITING_DECISION" />,
      routes([abstract('1'), abstract('2', { status: 'ACCEPTED' }), abstract('3', { status: 'RESUBMITTED' })]),
    );
    await screen.findAllByRole('link', { name: 'Title 1' });
    expect(new Set(cells())).toEqual(new Set(['Title 1', 'Title 3']));
  });

  it('searches titles and numbers, then clears', async () => {
    renderWithApi(<OrganizerAbstractsTable conferenceId="c-1" />, routes([abstract('1', { trackId: 't-1' }), abstract('2')]));
    await screen.findAllByRole('link', { name: 'Title 1' });
    expect((await screen.findAllByText('Clinical')).length).toBeGreaterThan(0);
    await userEvent.type(screen.getByLabelText('Search abstracts'), 'abs-2');
    expect(new Set(cells())).toEqual(new Set(['Title 2']));
    await userEvent.type(screen.getByLabelText('Search abstracts'), 'zzz');
    await userEvent.click(await screen.findByRole('button', { name: 'Clear filters' }));
    await waitFor(() => expect(new Set(cells()).size).toBe(2));
  });

  it('shows long lists in pages', async () => {
    renderWithApi(
      <OrganizerAbstractsTable conferenceId="c-1" />,
      routes(Array.from({ length: 51 }, (_, index) => abstract(String(index + 1)))),
    );
    await screen.findAllByRole('link', { name: 'Title 1' });
    expect(screen.queryByRole('link', { name: 'Title 51' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getAllByRole('link', { name: 'Title 51' }).length).toBeGreaterThan(0);
  });
});
