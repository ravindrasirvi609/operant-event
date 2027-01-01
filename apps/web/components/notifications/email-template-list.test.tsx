import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderWithApi } from '@/test/render-with-api';
import { EmailTemplateList } from './email-template-list';

describe('EmailTemplateList', () => {
  it('lets an organizer change a built-in text', async () => {
    const calls = renderWithApi(<EmailTemplateList organizationId="o-1" />, {
      'GET email-templates': () => [
        {
          id: null,
          organizationId: 'o-1',
          conferenceId: null,
          event: 'review.due',
          subject: 'Due {{dueDate}}',
          body: 'Text',
          variables: ['abstractTitle', 'dueDate'],
        },
      ],
      'GET conferences': () => [],
      'PUT email-templates/events/review.due': () => null,
    });

    expect(await screen.findByText('Review due soon')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
    expect(screen.getByText(/\{\{abstractTitle\}\}, \{\{dueDate\}\}/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(calls).toContain('PUT email-templates/events/review.due'));
  });
});
