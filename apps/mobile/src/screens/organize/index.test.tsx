import { render, screen } from '@testing-library/react-native';
import { useConferences } from '@/api/organizer';
import { ApiError } from '@/api/errors';
import { useOrganization } from '@/session/organization-provider';
import { OrganizeScreen } from '.';

jest.mock('expo-router', () => ({ useRouter: jest.fn() }));
jest.mock('expo-router/react-navigation', () => ({
  HeaderHeightContext: jest.requireActual('react').createContext(0),
}));
jest.mock('@/components/use-refresh-on-focus', () => ({ useRefreshOnFocus: jest.fn() }));
jest.mock('@/api/organizer', () => ({ useConferences: jest.fn() }));
jest.mock('@/session/organization-provider', () => ({ useOrganization: jest.fn() }));

it('lets people choose another organization when the events of this one do not load', async () => {
  const organizations = [
    { id: 'a', name: 'Heart Society' },
    { id: 'b', name: 'Lung Society' },
  ];
  jest.mocked(useOrganization).mockReturnValue({ organizations, active: organizations[0] } as never);
  jest.mocked(useConferences).mockReturnValue({
    data: undefined,
    error: new ApiError(403, 'No access.'),
    isPending: false,
    fetchStatus: 'idle',
    refetch: jest.fn(),
  } as never);
  await render(<OrganizeScreen />);
  expect(screen.getByText("This didn't load")).toBeTruthy();
  expect(screen.getByLabelText('Organization, Heart Society')).toBeTruthy();
});
