import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import type { MyAbstractDetail } from '@/lib/abstracts/types';
import { renderWithApi } from '@/test/render-with-api';
import { AbstractWizard } from './abstract-wizard';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

const none = { mobile: null, designation: null, department: null, city: null, country: null };
const existing: MyAbstractDetail = {
  id: 'a-1',
  conferenceId: 'c-1',
  trackId: null,
  submissionNumber: null,
  title: 'Sleep and memory',
  submissionType: 'E_POSTER',
  presentationPreference: null,
  status: 'DRAFT',
  submittedBy: 'u-1',
  currentVersionId: 'v-1',
  submittedAt: null,
  createdAt: '2027-01-01T00:00:00.000Z',
  updatedAt: '2027-01-01T00:00:00.000Z',
  formData: { background: 'We slept.', removed: 'Old answer' },
  authors: [
    {
      isPresenting: true,
      isCorresponding: false,
      author: { ...none, firstName: 'Ada', lastName: 'Lovelace', email: null, institution: 'Analytical Institute' },
    },
  ],
};
const field = { section: 'General', isRequired: false, optionsJson: null, status: 'ACTIVE' };
const fields = [
  { ...field, id: 'f-1', fieldKey: 'background', label: 'Background', fieldType: 'TEXT' },
  { ...field, id: 'f-2', fieldKey: 'authors', label: 'Authors', fieldType: 'AUTHOR_BLOCK' },
];

it('carries on with the saved answers and authors', async () => {
  const saveVersion = vi.fn();
  const saveAuthors = vi.fn();
  const user = userEvent.setup();
  renderWithApi(<AbstractWizard conferenceId="c-1" existing={existing} />, {
    'GET conferences/c-1/tracks-for-submission': () => [],
    'GET conferences/c-1/form-fields-for-submission': () => fields,
    'PUT abstracts/a-1/versions': saveVersion,
    'PUT abstracts/a-1/authors': saveAuthors,
  });

  expect(screen.getByLabelText('Title')).toHaveValue('Sleep and memory');
  expect(screen.getByLabelText('Submission type')).toHaveTextContent('E-poster');
  await user.click(screen.getByRole('button', { name: 'Next' }));
  expect(await screen.findByLabelText('Background')).toHaveValue('We slept.');

  await user.click(screen.getByRole('button', { name: 'Next' }));
  expect(await screen.findByLabelText('First name')).toHaveValue('Ada');
  expect(saveVersion).toHaveBeenCalledWith(expect.objectContaining({ formData: { background: 'We slept.' } }));

  await user.click(screen.getByRole('button', { name: 'Save authors' }));
  await waitFor(() =>
    expect(saveAuthors).toHaveBeenCalledWith({
      authors: [
        {
          firstName: 'Ada',
          lastName: 'Lovelace',
          institution: 'Analytical Institute',
          isPresenting: true,
          isCorresponding: false,
        },
      ],
    }),
  );
});

it('does not go past questions that could not be loaded', async () => {
  let isDown = true;
  const user = userEvent.setup();
  renderWithApi(<AbstractWizard conferenceId="c-1" existing={existing} />, {
    'GET conferences/c-1/tracks-for-submission': () => [],
    'GET conferences/c-1/form-fields-for-submission': () => {
      if (isDown) {
        throw new Error('Something broke.');
      }
      return fields;
    },
  });
  await user.click(screen.getByRole('button', { name: 'Next' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Something broke.');
  expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();

  isDown = false;
  await user.click(screen.getByRole('button', { name: 'Retry' }));
  expect(await screen.findByLabelText('Background')).toHaveValue('We slept.');
  expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled();
});
