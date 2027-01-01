import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithApi } from '@/test/render-with-api';
import { RegistrationCategoryList } from './registration-category-list';

describe('RegistrationCategoryList', () => {
  it('offers the form straight away when there is no category yet', async () => {
    renderWithApi(<RegistrationCategoryList conferenceId="c-1" />, {
      'GET conferences/c-1/registration-categories': () => [],
    });
    expect(await screen.findByLabelText('Name')).toBeInTheDocument();
  });
});
