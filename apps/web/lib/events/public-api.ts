import 'server-only';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { loadEnv } from '@/lib/env';
import type { Page } from '@/lib/api/page';
import type { DirectoryEvent, PublicEventPage, PublicOrganizationPage } from './types';

async function getPublic<T>(path: string): Promise<T> {
  const response = await fetch(`${loadEnv().BACKEND_API_URL}/${path}`, { cache: 'no-store' });
  if (response.status === 404) {
    notFound();
  }
  if (!response.ok) {
    throw new Error(`Loading the public page failed with status ${response.status}.`);
  }
  return (await response.json()) as T;
}

const organizationPath = (slug: string) => `public/organizations/${encodeURIComponent(slug)}`;

// cache(): the page and its metadata ask for the same thing in one request.
export const getPublicOrganization = cache((slug: string) => getPublic<PublicOrganizationPage>(organizationPath(slug)));
export const getPublicEvent = cache((organizationSlug: string, eventSlug: string) =>
  getPublic<PublicEventPage>(`${organizationPath(organizationSlug)}/events/${encodeURIComponent(eventSlug)}`),
);

/** Events of every organization. */
export function getEvents(when: 'upcoming' | 'past', { search, page }: { search: string; page: number }) {
  const query = new URLSearchParams({ when, page: String(page), ...(search && { search }) });
  return getPublic<Page<DirectoryEvent>>(`events?${query}`);
}
