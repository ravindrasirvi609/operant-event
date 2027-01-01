import { createContext, use, useEffect, useState, type PropsWithChildren } from 'react';
import { useOrganizations } from '@/api/account';
import type { Organization } from '@/api/types';
import { storage } from '@/lib/storage';

const KEY = 'active-organization';

interface Value {
  /** False until it is known whether this person belongs to any organization. */
  ready: boolean;
  organizations: Organization[];
  active: Organization | undefined;
  select(id: string): void;
}

const OrganizationContext = createContext<Value | null>(null);

export function useOrganization(): Value {
  const value = use(OrganizationContext);
  if (!value) {
    throw new Error('useOrganization needs an OrganizationProvider above it.');
  }
  return value;
}

/** Which organization the Organize tab works in. Attendee, author and reviewer screens do not need one. */
export function OrganizationProvider({ children }: PropsWithChildren) {
  const { data: organizations = [], isPending, fetchStatus } = useOrganizations();
  const [saved, setSaved] = useState<string | null>();

  useEffect(() => {
    storage.get(KEY).then(setSaved, () => setSaved(null));
  }, []);

  function select(id: string) {
    setSaved(id);
    void storage.set(KEY, id);
  }

  return (
    <OrganizationContext
      value={{
        ready: saved !== undefined && !(isPending && fetchStatus === 'fetching'),
        organizations,
        // A saved choice may be of somebody else, or of an organization they have left.
        active: organizations.find(({ id }) => id === saved) ?? organizations[0],
        select,
      }}
    >
      {children}
    </OrganizationContext>
  );
}
