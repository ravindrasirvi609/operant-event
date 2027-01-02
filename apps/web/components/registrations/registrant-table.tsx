'use client';

import { Users } from 'lucide-react';
import { useState } from 'react';
import { AsyncBoundary } from '@/components/query/async-boundary';
import {
  REGISTRATION_STATUS_LABELS,
  RegistrationStatusBadge,
} from '@/components/registrations/registration-status-badge';
import { Button } from '@/components/ui/button';
import { EmptyState, NoMatches } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Pager } from '@/components/ui/pager';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useRegistrants } from '@/hooks/use-registrations';
import { formatDate } from '@/lib/format/date';
import { formatMoney } from '@/lib/format/money';
import { REGISTRATION_STATUSES, type Registrant, type RegistrationStatus } from '@/lib/registrations/types';
import { cn } from '@/lib/utils';

const NO_FILTER = { search: '', status: undefined as RegistrationStatus | undefined, page: 1 };

export function RegistrantTable({ conferenceId }: { conferenceId: string }) {
  const [filter, setFilter] = useState(NO_FILTER);
  const [searchText, setSearchText] = useState('');
  const registrantsQuery = useRegistrants(conferenceId, filter);
  const isFiltered = Boolean(filter.search || filter.status);

  function clearFilters() {
    setSearchText('');
    setFilter(NO_FILTER);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <form
          role="search"
          className="flex flex-1 gap-2 sm:max-w-md"
          onSubmit={(event) => {
            event.preventDefault();
            setFilter({ ...filter, search: searchText.trim(), page: 1 });
          }}
        >
          <Input
            type="search"
            aria-label="Search registrants"
            placeholder="Name, email or number"
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
          />
          <Button type="submit" variant="outline">
            Search
          </Button>
        </form>
        <Select
          value={filter.status ?? 'ALL'}
          onValueChange={(value) =>
            setFilter({ ...filter, status: REGISTRATION_STATUSES.find((status) => status === value), page: 1 })
          }
        >
          <SelectTrigger aria-label="Status" className="w-full sm:w-44">
            <SelectValue>{filter.status ? REGISTRATION_STATUS_LABELS[filter.status] : 'All statuses'}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All statuses</SelectItem>
            {REGISTRATION_STATUSES.map((status) => (
              <SelectItem key={status} value={status}>
                {REGISTRATION_STATUS_LABELS[status]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <AsyncBoundary
        query={registrantsQuery}
        isEmpty={({ total }) => total === 0}
        empty={<NoRegistrants isFiltered={isFiltered} onClear={clearFilters} />}
      >
        {(page) => (
          <div
            aria-busy={registrantsQuery.isPlaceholderData}
            className={cn('space-y-4 transition-opacity', registrantsQuery.isPlaceholderData && 'opacity-60')}
          >
            <RegistrantRows registrants={page.items} />
            <RegistrantCards registrants={page.items} />
            <Pager page={page} onPageChange={(next) => setFilter({ ...filter, page: next })} />
          </div>
        )}
      </AsyncBoundary>
    </div>
  );
}

function NoRegistrants({ isFiltered, onClear }: { isFiltered: boolean; onClear: () => void }) {
  return isFiltered ? (
    <NoMatches
      title="No registrants match"
      description="Try another name, email, number or status."
      onClear={onClear}
    />
  ) : (
    <EmptyState
      icon={Users}
      title="No registrants yet"
      description="People appear here as soon as they register for this conference."
    />
  );
}

function RegistrantRows({ registrants }: { registrants: Registrant[] }) {
  return (
    <div className="overflow-hidden rounded-xl border max-md:hidden">
      <Table>
        <TableHeader className="bg-muted/50">
          <TableRow className="hover:bg-transparent">
            <TableHead className="pl-4">Name</TableHead>
            <TableHead>Number</TableHead>
            <TableHead>Type</TableHead>
            <TableHead>Registered</TableHead>
            <TableHead className="text-right">Amount</TableHead>
            <TableHead className="pr-4 pl-8">Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {registrants.map((registrant) => (
            <TableRow key={registrant.id}>
              <TableCell className="py-2.5 pl-4">
                <div className="font-medium">{fullName(registrant)}</div>
                <div className="text-muted-foreground">{registrant.user.email}</div>
              </TableCell>
              <TableCell className="tabular-nums">{registrant.registrationNumber}</TableCell>
              <TableCell>{registrationTypeName(registrant.registrationType)}</TableCell>
              <TableCell>{registeredOn(registrant)}</TableCell>
              <TableCell className="text-right tabular-nums">
                {formatMoney(registrant.totalAmount, registrant.currency)}
              </TableCell>
              <TableCell className="pr-4 pl-8">
                <RegistrationStatusBadge status={registrant.status} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function RegistrantCards({ registrants }: { registrants: Registrant[] }) {
  return (
    <ul className="divide-y rounded-xl border md:hidden">
      {registrants.map((registrant) => (
        <li key={registrant.id} className="space-y-2 p-4 text-sm">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-medium break-words">{fullName(registrant)}</p>
              <p className="break-all text-muted-foreground">{registrant.user.email}</p>
            </div>
            <RegistrationStatusBadge status={registrant.status} />
          </div>
          <div className="flex items-end justify-between gap-3 text-muted-foreground">
            <div>
              <p>{registrationTypeName(registrant.registrationType)}</p>
              <p className="tabular-nums">
                {registrant.registrationNumber}, {registeredOn(registrant)}
              </p>
            </div>
            <p className="font-medium whitespace-nowrap text-foreground tabular-nums">
              {formatMoney(registrant.totalAmount, registrant.currency)}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}

const fullName = ({ user }: Registrant) => `${user.firstName} ${user.lastName}`;

const registeredOn = ({ registeredAt }: Registrant) => formatDate(registeredAt);

export function registrationTypeName({ name, category }: { name: string; category: { name: string } }) {
  return name === category.name ? name : `${category.name} · ${name}`;
}
