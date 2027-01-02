'use client';

import { CalendarDays, Search } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { useActiveOrganization } from '@/hooks/use-active-organization';
import { useConferenceNav } from '@/hooks/use-conference-nav';
import { useConferences } from '@/hooks/use-conferences';
import { useOrganizationCan } from '@/hooks/use-organization-can';
import { conferenceIdFromPath, organizationNav, type NavItem } from '@/lib/navigation/organizer-nav';

/** Jump to any page or conference; opens with Cmd+K or Ctrl+K. */
export function QuickSearch() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setOpen((current) => !current);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <>
      <Button
        variant="outline"
        aria-label="Search"
        aria-keyshortcuts="Meta+K Control+K"
        className="text-muted-foreground max-md:size-9 max-md:border-transparent max-md:bg-transparent md:w-52 md:justify-start"
        onClick={() => setOpen(true)}
      >
        <Search aria-hidden="true" />
        <span className="max-md:hidden">Search</span>
      </Button>
      <CommandDialog open={open} onOpenChange={setOpen} title="Search" description="Jump to a page or a conference.">
        <Command>
          <CommandInput placeholder="Search pages and conferences" />
          <SearchResults close={() => setOpen(false)} />
        </Command>
      </CommandDialog>
    </>
  );
}

function SearchResults({ close }: { close: () => void }) {
  const router = useRouter();
  const conferenceId = conferenceIdFromPath(usePathname());
  const { activeOrgId } = useActiveOrganization();
  const { data: conferences = [] } = useConferences();
  const can = useOrganizationCan(activeOrgId);
  const organizationPages = activeOrgId ? organizationNav(activeOrgId, can) : [];

  function go(href: string) {
    close();
    router.push(href);
  }

  return (
    <CommandList>
      <CommandEmpty>Nothing found. Try another word.</CommandEmpty>
      {conferenceId ? <ConferencePages conferenceId={conferenceId} go={go} /> : null}
      {conferences.length > 0 ? (
        <CommandGroup heading="Conferences">
          {conferences.map(({ id, name }) => (
            <CommandItem key={id} value={`${name} ${id}`} onSelect={() => go(`/conferences/${id}`)}>
              <CalendarDays aria-hidden="true" /> {name}
            </CommandItem>
          ))}
        </CommandGroup>
      ) : null}
      {organizationPages.length > 0 ? <Pages heading="Organization" items={organizationPages} go={go} /> : null}
    </CommandList>
  );
}

function ConferencePages({ conferenceId, go }: { conferenceId: string; go: (href: string) => void }) {
  const { groups } = useConferenceNav(conferenceId);
  return <Pages heading="This conference" items={groups.flatMap((group) => group.items)} go={go} />;
}

function Pages({ heading, items, go }: { heading: string; items: NavItem[]; go: (href: string) => void }) {
  return (
    <CommandGroup heading={heading}>
      {items.map(({ label, href, icon: Icon }) => (
        <CommandItem key={href} value={label} onSelect={() => go(href)}>
          <Icon aria-hidden="true" /> {label}
        </CommandItem>
      ))}
    </CommandGroup>
  );
}
