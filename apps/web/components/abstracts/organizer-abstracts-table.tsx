'use client';

import { FileText } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { AbstractStatusBadge } from '@/components/abstracts/abstract-status-badge';
import { AsyncBoundary } from '@/components/query/async-boundary';
import { EmptyState, NoMatches } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Pager } from '@/components/ui/pager';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useOrganizerAbstracts } from '@/hooks/use-organizer-abstracts';
import { useTracks } from '@/hooks/use-tracks';
import { ABSTRACT_STATUS_LABELS, SUBMISSION_TYPE_LABELS } from '@/lib/abstracts/labels';
import {
  ABSTRACT_STATUSES,
  AWAITING_DECISION_STATUSES,
  type Abstract,
  type AbstractStatus,
} from '@/lib/abstracts/types';
import { paginate } from '@/lib/api/page';
import { formatDate } from '@/lib/format/date';

export type AbstractFilter = AbstractStatus | 'ALL' | 'AWAITING_DECISION';

const FILTER_LABELS: Record<AbstractFilter, string> = {
  ALL: 'All statuses',
  AWAITING_DECISION: 'Awaiting a decision',
  ...ABSTRACT_STATUS_LABELS,
};

interface ListProps {
  conferenceId: string;
  abstracts: Abstract[];
  trackNames: Map<string, string>;
}

/** The API returns every abstract at once, so searching, filtering and paging happen here. */
export function OrganizerAbstractsTable({
  conferenceId,
  initialStatus = 'ALL',
}: {
  conferenceId: string;
  initialStatus?: AbstractFilter;
}) {
  const abstractsQuery = useOrganizerAbstracts(conferenceId);
  const tracksQuery = useTracks(conferenceId);
  const [status, setStatus] = useState(initialStatus);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const trackNames = new Map((tracksQuery.data ?? []).map((track) => [track.id, track.name]));

  const matches = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return (abstractsQuery.data ?? []).filter(
      (abstract) =>
        matchesStatus(abstract.status, status) &&
        `${abstract.title} ${abstract.submissionNumber ?? ''}`.toLowerCase().includes(needle),
    );
  }, [abstractsQuery.data, status, search]);

  function clearFilters() {
    setSearch('');
    setStatus('ALL');
    setPage(1);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <Input
          type="search"
          aria-label="Search abstracts"
          placeholder="Title or submission number"
          className="sm:max-w-sm"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
        />
        <Select
          value={status}
          onValueChange={(value) => {
            setStatus(value as AbstractFilter);
            setPage(1);
          }}
        >
          <SelectTrigger aria-label="Status" className="w-full sm:w-52">
            <SelectValue>{FILTER_LABELS[status]}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">{FILTER_LABELS.ALL}</SelectItem>
            <SelectItem value="AWAITING_DECISION">{FILTER_LABELS.AWAITING_DECISION}</SelectItem>
            <SelectSeparator />
            {ABSTRACT_STATUSES.map((value) => (
              <SelectItem key={value} value={value}>
                {FILTER_LABELS[value]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <AsyncBoundary
        query={abstractsQuery}
        empty={
          <EmptyState
            icon={FileText}
            title="No abstracts yet"
            description="Drafts and submissions appear here as soon as authors start writing."
          />
        }
      >
        {() => {
          if (matches.length === 0) {
            return (
              <NoMatches
                title="No abstracts match"
                description="Try another title, number or status."
                onClear={clearFilters}
              />
            );
          }
          const shown = paginate(matches, page);
          const list = { conferenceId, abstracts: shown.items, trackNames };
          return (
            <div className="space-y-4">
              <AbstractRows {...list} />
              <AbstractCards {...list} />
              <Pager page={shown} onPageChange={setPage} />
            </div>
          );
        }}
      </AsyncBoundary>
    </div>
  );
}

function matchesStatus(status: AbstractStatus, filter: AbstractFilter): boolean {
  if (filter === 'AWAITING_DECISION') {
    return AWAITING_DECISION_STATUSES.includes(status);
  }
  return filter === 'ALL' || filter === status;
}

function AbstractRows({ conferenceId, abstracts, trackNames }: ListProps) {
  return (
    <div className="overflow-hidden rounded-xl border max-md:hidden">
      <Table>
        <TableHeader className="bg-muted/50">
          <TableRow className="hover:bg-transparent">
            <TableHead className="pl-4">Abstract</TableHead>
            <TableHead>Type</TableHead>
            {trackNames.size > 0 ? <TableHead>Track</TableHead> : null}
            <TableHead>Submitted</TableHead>
            <TableHead className="pr-4">Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {abstracts.map((abstract) => (
            <TableRow key={abstract.id} className="relative">
              <TableCell className="min-w-64 py-2.5 pl-4 whitespace-normal">
                <AbstractLink conferenceId={conferenceId} abstract={abstract} />
                <div className="text-muted-foreground tabular-nums">{abstract.submissionNumber ?? 'No number yet'}</div>
              </TableCell>
              <TableCell>{SUBMISSION_TYPE_LABELS[abstract.submissionType]}</TableCell>
              {trackNames.size > 0 ? (
                <TableCell className="whitespace-normal">{trackNames.get(abstract.trackId ?? '') ?? 'None'}</TableCell>
              ) : null}
              <TableCell>{abstract.submittedAt ? formatDate(abstract.submittedAt) : 'Not yet'}</TableCell>
              <TableCell className="pr-4">
                <AbstractStatusBadge status={abstract.status} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function AbstractCards({ conferenceId, abstracts, trackNames }: ListProps) {
  return (
    <ul className="divide-y rounded-xl border md:hidden">
      {abstracts.map((abstract) => (
        <li key={abstract.id} className="relative space-y-2 p-4 text-sm">
          <AbstractLink conferenceId={conferenceId} abstract={abstract} />
          <div className="flex items-end justify-between gap-3 text-muted-foreground">
            <div className="min-w-0">
              <p className="tabular-nums">{abstract.submissionNumber ?? 'No number yet'}</p>
              <p>
                {[SUBMISSION_TYPE_LABELS[abstract.submissionType], trackNames.get(abstract.trackId ?? '')]
                  .filter(Boolean)
                  .join(', ')}
              </p>
            </div>
            <AbstractStatusBadge status={abstract.status} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** The link covers its whole row or card. */
function AbstractLink({ conferenceId, abstract }: { conferenceId: string; abstract: Abstract }) {
  return (
    <Link
      href={`/conferences/${conferenceId}/abstracts/${abstract.id}`}
      className="font-medium break-words outline-none after:absolute after:inset-0 after:rounded-sm focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
    >
      {abstract.title}
    </Link>
  );
}
