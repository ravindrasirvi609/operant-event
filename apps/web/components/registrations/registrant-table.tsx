'use client';

import { useState } from 'react';
import { AsyncBoundary } from '@/components/query/async-boundary';
import { RegistrationStatusBadge } from '@/components/registrations/registration-status-badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Pager } from '@/components/ui/pager';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useRegistrants } from '@/hooks/use-registrations';

export function RegistrantTable({ conferenceId }: { conferenceId: string }) {
  const [filter, setFilter] = useState({ search: '', page: 1 });
  const registrantsQuery = useRegistrants(conferenceId, filter);

  return (
    <div className="space-y-4">
      <form
        className="flex max-w-md gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const search = new FormData(event.currentTarget).get('search');
          setFilter({ search: String(search).trim(), page: 1 });
        }}
      >
        <Input name="search" type="search" aria-label="Search registrants" placeholder="Name, email or number" />
        <Button type="submit" variant="outline">
          Search
        </Button>
      </form>
      <AsyncBoundary
        query={registrantsQuery}
        isEmpty={({ total }) => total === 0}
        empty={<p className="text-sm text-muted-foreground">No registrations found.</p>}
      >
        {(page) => (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  {['Number', 'Name', 'Email', 'Type', 'Amount', 'Registered', 'Status'].map((heading) => (
                    <TableHead key={heading}>{heading}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {page.items.map((registration) => (
                  <TableRow key={registration.id}>
                    <TableCell>{registration.registrationNumber}</TableCell>
                    <TableCell>{`${registration.user.firstName} ${registration.user.lastName}`}</TableCell>
                    <TableCell>{registration.user.email}</TableCell>
                    <TableCell>{registrationTypeName(registration.registrationType)}</TableCell>
                    <TableCell>{`${registration.currency} ${registration.totalAmount}`}</TableCell>
                    <TableCell>{new Date(registration.registeredAt).toLocaleDateString()}</TableCell>
                    <TableCell>
                      <RegistrationStatusBadge status={registration.status} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Pager page={page} onPageChange={(next) => setFilter({ ...filter, page: next })} />
          </>
        )}
      </AsyncBoundary>
    </div>
  );
}

export function registrationTypeName({ name, category }: { name: string; category: { name: string } }) {
  return name === category.name ? name : `${category.name} · ${name}`;
}
