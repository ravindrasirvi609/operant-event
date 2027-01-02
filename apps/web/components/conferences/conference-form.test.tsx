import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ConferenceForm } from './conference-form';

const inZone = (timeZone: string) =>
  vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({ timeZone } as Intl.ResolvedDateTimeFormatOptions);

describe('ConferenceForm time zone', () => {
  afterEach(() => vi.restoreAllMocks());

  it('starts with where the organizer is', () => {
    inZone('Asia/Calcutta');
    render(<ConferenceForm onSubmit={vi.fn()} submitLabel="Create" />);
    expect(screen.getByRole('combobox')).toHaveTextContent('Asia/Kolkata');
  });

  it('keeps the zone of an existing event', () => {
    inZone('Asia/Calcutta');
    render(<ConferenceForm defaultValues={{ timezone: 'Europe/Paris' }} onSubmit={vi.fn()} submitLabel="Save" />);
    expect(screen.getByRole('combobox')).toHaveTextContent('Europe/Paris');
  });
});
