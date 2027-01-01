import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderWithApi } from '@/test/render-with-api';
import { NotificationList } from './notification-list';

const notification = {
  id: 'n-1',
  title: 'Abstract accepted',
  message: 'Your abstract was accepted.',
  entityType: 'abstract',
  entityId: 'abs-1',
  readAt: null,
  createdAt: '2027-01-01T10:00:00.000Z',
};

describe('NotificationList', () => {
  it('lists notifications and links to what they are about', async () => {
    renderWithApi(<NotificationList />, { 'GET notifications/my': () => [notification] });
    expect(await screen.findByText('Your abstract was accepted.')).toBeInTheDocument();
    expect(screen.getByRole('link')).toHaveAttribute('href', '/my-abstracts/abs-1');
  });

  it('marks one as read', async () => {
    const calls = renderWithApi(<NotificationList />, {
      'GET notifications/my': () => [notification],
      'PATCH notifications/n-1/read': () => notification,
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Mark read' }));
    await waitFor(() => expect(calls).toContain('PATCH notifications/n-1/read'));
  });

  it('says so when there is nothing to show', async () => {
    renderWithApi(<NotificationList />, { 'GET notifications/my': () => [] });
    expect(await screen.findByText(/no notifications/i)).toBeInTheDocument();
  });
});
