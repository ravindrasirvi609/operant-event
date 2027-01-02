import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { renderWithApi } from '@/test/render-with-api';
import { CertificateGenerationPanel } from './certificate-generation-panel';

it('moves a field with the arrow keys, from where the PDF has it', async () => {
  URL.createObjectURL = () => 'blob:template';
  URL.revokeObjectURL = () => {};
  const save = vi.fn();
  renderWithApi(<CertificateGenerationPanel conferenceId="c-1" />, {
    'GET conferences/c-1/certificates': () => [],
    'GET conferences/c-1/settings': () => ({
      certificateTemplateFileId: 'f-1',
      certificateTemplateMimeType: 'image/png',
      certificateTemplateFieldPositions: null,
    }),
    'GET conferences/c-1/settings/certificate-template': () => null,
    'PUT conferences/c-1/settings': save,
  });
  const marker = await screen.findByRole('button', { name: 'Move Conference Name field' });
  expect(marker).toHaveStyle({ left: '50%', top: '62%' });
  fireEvent.keyDown(marker, { key: 'ArrowRight' });
  fireEvent.keyDown(marker, { key: 'ArrowUp' });
  await userEvent.click(screen.getByRole('button', { name: 'Save positions' }));
  await waitFor(() =>
    expect(save).toHaveBeenCalledWith({
      certificateTemplateFieldPositions: {
        participantName: { x: 50, y: 48 },
        conferenceName: { x: 51, y: 61 },
        date: { x: 50, y: 75 },
        certificateNumber: { x: 50, y: 85 },
        qrCode: { x: 90, y: 85 },
      },
    }),
  );
});
