import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { vi } from 'vitest';

/**
 * Renders with a fresh query cache and answers API calls from `routes`, keyed
 * by "METHOD path". Returns the calls made, in order.
 */
export function renderWithApi(ui: ReactElement, routes: Record<string, () => unknown>) {
  const calls: string[] = [];
  vi.stubGlobal('fetch', (url: string, init?: RequestInit) => {
    const key = `${init?.method ?? 'GET'} ${url.replace('/api/proxy/', '')}`;
    calls.push(key);
    const route = routes[key];
    return Promise.resolve(
      route ? Response.json(route() ?? null) : Response.json({ message: `No route for ${key}` }, { status: 404 }),
    );
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
  return calls;
}
