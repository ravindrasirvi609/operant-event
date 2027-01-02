import { useQuery } from '@tanstack/react-query';
import { render, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api/backend';
import { QueryProvider } from './query-provider';

function Page() {
  useQuery({ queryKey: ['x'], queryFn: () => Promise.reject(new ApiError(401, 'Unauthorized')) });
  return null;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

it('opens the login page when a request finds the session over', async () => {
  const assign = vi.fn();
  vi.stubGlobal('location', { pathname: '/my-events', search: '', assign });
  render(
    <QueryProvider>
      <Page />
    </QueryProvider>,
  );
  await waitFor(() => expect(assign).toHaveBeenCalledWith('/login?returnTo=%2Fmy-events'));
});
