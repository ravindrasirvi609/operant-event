import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { renderWithApi } from '@/test/render-with-api';
import { useRecordDecision, useRequestRevision } from './use-decisions';
import { useOrganizerAbstract } from './use-organizer-abstracts';

function Probe() {
  const abstract = useOrganizerAbstract('c-1', 'a-1');
  const decide = useRecordDecision('a-1');
  const revise = useRequestRevision('a-1');
  return (
    <>
      <p>{abstract.data?.status}</p>
      <button onClick={() => decide.mutate({ decision: 'ACCEPTED' })}>decide</button>
      <button onClick={() => revise.mutate({ reason: 'x' })}>revise</button>
    </>
  );
}

it.each([
  ['decide', 'POST abstracts/a-1/decision', 'ACCEPTED'],
  ['revise', 'POST abstracts/a-1/request-revision', 'REVISION_REQUIRED'],
])('%s shows the new status straight away', async (button, route, after) => {
  let status = 'UNDER_REVIEW';
  renderWithApi(<Probe />, {
    'GET conferences/c-1/abstracts/a-1': () => ({ status }),
    [route]: () => {
      status = after;
    },
  });
  await screen.findByText('UNDER_REVIEW');
  await userEvent.click(screen.getByText(button));
  expect(await screen.findByText(after)).toBeInTheDocument();
});
