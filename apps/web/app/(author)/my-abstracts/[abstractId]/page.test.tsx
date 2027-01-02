import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { act, Suspense } from 'react';
import { toast } from 'sonner';
import { expect, it, vi } from 'vitest';
import { renderWithApi } from '@/test/render-with-api';
import MyAbstractDetailPage from './page';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

async function askToWithdraw(withdraw: () => unknown) {
  await act(async () => {
    renderWithApi(
      <Suspense>
        <MyAbstractDetailPage params={Promise.resolve({ abstractId: 'a-1' })} />
      </Suspense>,
      {
        'GET abstracts/mine': () => [{ id: 'a-1', title: 'Sleep', submissionType: 'E_POSTER', status: 'SUBMITTED' }],
        'POST abstracts/a-1/withdraw': withdraw,
      },
    );
  });
  expect(await screen.findByText('E-poster')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Withdraw' }));
  await userEvent.click(await screen.findByRole('button', { name: 'Withdraw' }));
}

it('closes the question once the abstract is withdrawn', async () => {
  await askToWithdraw(() => null);
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(toast.success).toHaveBeenCalledWith('Abstract withdrawn');
});

it('says why an abstract was not withdrawn', async () => {
  await askToWithdraw(() => {
    throw new Error('It was decided already.');
  });
  await waitFor(() => expect(toast.error).toHaveBeenCalledWith('It was decided already.'));
});
