'use client';

import { useState } from 'react';
import { AsyncBoundary } from '@/components/query/async-boundary';
import { Pager } from '@/components/ui/pager';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useAuditLog } from '@/hooks/use-audit-log';
import { formatDateTime } from '@/lib/format/date';

/** 'ConferenceSettings' -> 'conference settings' */
const toWords = (name: string) => name.replace(/(?<=[a-z])(?=[A-Z])/g, ' ').toLowerCase();

function describe(entityType: string, action: string) {
  const text = `${toWords(entityType)}: ${toWords(action)}`;
  return text[0].toUpperCase() + text.slice(1);
}

export function AuditLogTable({ organizationId }: { organizationId: string }) {
  const [pageNumber, setPageNumber] = useState(1);
  return (
    <AsyncBoundary
      query={useAuditLog(organizationId, pageNumber)}
      isEmpty={({ total }) => total === 0}
      empty={<p className="text-sm text-muted-foreground">No changes recorded yet.</p>}
    >
      {(page) => (
        <div className="space-y-4">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>When</TableHead>
                <TableHead>Who</TableHead>
                <TableHead>What</TableHead>
                <TableHead>Details</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {page.items.map((entry) => (
                <TableRow key={entry.id}>
                  <TableCell>{formatDateTime(entry.createdAt)}</TableCell>
                  <TableCell title={entry.actor?.email}>
                    {entry.actor ? `${entry.actor.firstName} ${entry.actor.lastName}` : 'Unknown'}
                  </TableCell>
                  <TableCell>{describe(entry.entityType, entry.action)}</TableCell>
                  <TableCell>
                    <details>
                      <summary className="cursor-pointer">Show</summary>
                      <p className="mt-1 text-xs text-muted-foreground">ID {entry.entityId}</p>
                      <pre className="max-w-md whitespace-pre-wrap break-words text-xs">
                        {JSON.stringify(entry.newValues, null, 2)}
                      </pre>
                    </details>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Pager page={page} onPageChange={setPageNumber} />
        </div>
      )}
    </AsyncBoundary>
  );
}
