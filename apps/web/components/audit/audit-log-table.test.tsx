import { screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { renderWithApi } from '@/test/render-with-api';
import { AuditLogTable } from './audit-log-table';

it('says in words who changed what', async () => {
  renderWithApi(<AuditLogTable organizationId="o-1" />, {
    'GET audit-log?page=1': () => ({
      items: [
        {
          id: 'a-1',
          action: 'updateStatus',
          entityType: 'ConferenceSettings',
          entityId: 'c-1',
          newValues: { status: 'ACTIVE' },
          createdAt: '2027-01-01T10:00:00.000Z',
          actor: { id: 'u-1', firstName: 'Asha', lastName: 'Rao', email: 'asha@example.com' },
        },
      ],
      total: 1,
      page: 1,
      pageSize: 50,
    }),
  });
  expect(await screen.findByText('Asha Rao')).toBeInTheDocument();
  expect(screen.getByText('Conference settings: update status')).toBeInTheDocument();
  expect(screen.getByText(/"status": "ACTIVE"/)).toBeInTheDocument();
});
