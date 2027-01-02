import { fireEvent, render, screen } from '@testing-library/react-native';
import { useConferenceCertificates, useGenerateCertificates, useIssueCertificate } from '@/api/organizer';
import type { CertificateStatus } from '@/api/types';
import { ConferenceCertificatesScreen } from './certificates';

jest.mock('@/components/use-refresh-on-focus', () => ({ useRefreshOnFocus: jest.fn() }));
jest.mock('@/api/organizer', () => ({
  useConferenceCertificates: jest.fn(),
  useGenerateCertificates: jest.fn(),
  useIssueCertificate: jest.fn(),
}));

const issue = jest.fn();

async function open(status: CertificateStatus, generated?: unknown[]) {
  const certificate = {
    id: 'certificate-1',
    status,
    certificateType: 'PARTICIPATION',
    certificateNumber: 'CERT-1',
    registration: { registrationNumber: 'REG-1', user: { firstName: 'Asha', lastName: 'Rao' } },
  };
  jest.mocked(useConferenceCertificates).mockReturnValue({ data: [certificate], error: null } as never);
  jest
    .mocked(useGenerateCertificates)
    .mockReturnValue({ error: null, isSuccess: generated !== undefined, data: generated } as never);
  jest.mocked(useIssueCertificate).mockReturnValue({ error: null, mutate: issue } as never);
  await render(<ConferenceCertificatesScreen conferenceId="conference-1" />);
}

it('issues a certificate that the API has just made', async () => {
  await open('ELIGIBLE');
  await fireEvent.press(screen.getByText('Issue'));
  expect(issue).toHaveBeenCalledWith('certificate-1');
});

it.each(['ISSUED', 'REVOKED'] as const)('does not issue a certificate that is %s', async (status) => {
  await open(status);
  expect(screen.queryByText('Issue')).toBeNull();
});

it('says how many certificates were made', async () => {
  await open('ELIGIBLE', [{}, {}]);
  expect(screen.getByText('2 new certificates to issue.')).toBeTruthy();
});

it('says when there was nothing to make', async () => {
  await open('ISSUED', []);
  expect(screen.getByText('Nobody else has earned a certificate yet.')).toBeTruthy();
});
