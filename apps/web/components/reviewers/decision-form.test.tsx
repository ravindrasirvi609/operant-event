import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithApi } from '@/test/render-with-api';
import { DecisionForm } from './decision-form';

const onDone = vi.fn();
const bodies: unknown[] = [];

function renderForm() {
  const calls = renderWithApi(<DecisionForm abstractId="a-1" onDone={onDone} />, {
    'POST abstracts/a-1/decision': () => ({}),
    'POST abstracts/a-1/request-revision': () => ({}),
  });
  const send = globalThis.fetch;
  vi.stubGlobal('fetch', (url: string, init?: RequestInit) => {
    bodies.push(JSON.parse(String(init?.body ?? 'null')));
    return send(url, init);
  });
  return calls;
}

describe('DecisionForm', () => {
  beforeEach(() => {
    onDone.mockClear();
    bodies.length = 0;
  });

  it('records a decision', async () => {
    const calls = renderForm();
    await userEvent.click(screen.getByRole('radio', { name: /^Accept/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Accept abstract' }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(calls).toEqual(['POST abstracts/a-1/decision']);
    expect(bodies).toEqual([{ decision: 'ACCEPTED' }]);
  });

  it('asks for a revision the way that tells the author, with a reason and no blank date', async () => {
    const calls = renderForm();
    await userEvent.click(screen.getByRole('radio', { name: /revision/i }));
    await userEvent.click(screen.getByRole('button', { name: 'Ask for revision' }));
    expect(await screen.findByText(/tell the author what to change/i)).toBeInTheDocument();
    expect(calls).toEqual([]);

    await userEvent.type(screen.getByLabelText('What should change'), 'Add the sample size');
    await userEvent.click(screen.getByRole('button', { name: 'Ask for revision' }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(calls).toEqual(['POST abstracts/a-1/request-revision']);
    expect(bodies).toEqual([{ reason: 'Add the sample size' }]);
  });
});
