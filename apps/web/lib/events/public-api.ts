import 'server-only';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { loadEnv } from '@/lib/env';
import type { PublicEventPage, PublicOrganizationPage } from './types';

async function getPublic<T>(...segments: string[]): Promise<T> {
  const path = segments.map(encodeURIComponent).join('/');
  const response = await fetch(`${loadEnv().BACKEND_API_URL}/public/organizations/${path}`, { cache: 'no-store' });
  if (response.status === 404) {
    notFound();
  }
  if (!response.ok) {
    throw new Error(`Loading the public page failed with status ${response.status}.`);
  }
  return (await response.json()) as T;
}

// cache(): the page and its metadata ask for the same thing in one request.
export const getPublicOrganization = cache((slug: string) => getPublic<PublicOrganizationPage>(slug));
export const getPublicEvent = cache((organizationSlug: string, eventSlug: string) =>
  getPublic<PublicEventPage>(organizationSlug, 'events', eventSlug),
);
