import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { RoleEditor } from './role-editor';

it('names permissions in plain words and saves their keys', async () => {
  const onSubmit = vi.fn().mockResolvedValue(undefined);
  render(<RoleEditor onSubmit={onSubmit} />);
  expect(screen.getByRole('group', { name: 'Email templates' })).toBeInTheDocument();

  await userEvent.type(screen.getByLabelText('Role name'), 'Helper');
  await userEvent.click(screen.getByLabelText('Check in attendees'));
  await userEvent.click(screen.getByRole('button', { name: 'Create role' }));

  expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ name: 'Helper', permissions: ['checkin.manage'] }));
});
