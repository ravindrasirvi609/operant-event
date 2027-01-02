import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { vi } from 'vitest';

/**
 * Renders with a fresh query cache and answers API calls from `routes`, keyed
 * by "METHOD path" and given what was sent. Returns the calls made, in order.
 */
export function renderWithApi(ui: ReactElement, routes: Record<string, (body?: unknown) => unknown>) {
  const calls: string[] = [];
  vi.stubGlobal('fetch', (url: string, init?: RequestInit) => {
    const key = `${init?.method ?? 'GET'} ${url.replace('/api/proxy/', '')}`;
    calls.push(key);
    const route = routes[key];
    const body: unknown = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
    return Promise.resolve(
      route ? Response.json(route(body) ?? null) : Response.json({ message: `No route for ${key}` }, { status: 404 }),
    );
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
  return calls;
}
