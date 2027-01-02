import { fireEvent, render, screen } from '@testing-library/react-native';
import { useMyAbstract, useSaveDraft, useSubmissionForm } from '@/api/abstracts';
import { EditAbstractScreen } from './edit-abstract';

jest.mock('expo-router', () => ({
  Stack: { Screen: () => null },
  useNavigation: jest.fn(),
  useRouter: jest.fn(),
}));
jest.mock('expo-router/react-navigation', () => ({
  HeaderHeightContext: jest.requireActual('react').createContext(0),
  usePreventRemove: jest.fn(),
}));
jest.mock('@/components/use-refresh-on-focus', () => ({ useRefreshOnFocus: jest.fn() }));
jest.mock('@/api/files', () => ({}));
jest.mock('@/api/abstracts', () => ({
  useMyAbstract: jest.fn(),
  useSaveDraft: jest.fn(),
  useSubmissionForm: jest.fn(),
}));

const saving = (isPending: boolean) =>
  jest.mocked(useSaveDraft).mockReturnValue({ isPending, variables: { submit: false } } as never);

it('takes no changes while it saves', async () => {
  jest.mocked(useMyAbstract).mockReturnValue({ data: undefined } as never);
  jest.mocked(useSubmissionForm).mockReturnValue({ data: { fields: [], tracks: [] }, error: null } as never);
  saving(false);
  await render(<EditAbstractScreen conferenceId="conference-1" />);
  const title = () => screen.getByLabelText('Title');
  await fireEvent.changeText(title(), 'Before');
  expect(title().props.value).toBe('Before');

  saving(true);
  await screen.rerender(<EditAbstractScreen conferenceId="conference-1" />);
  await fireEvent.changeText(title(), 'During');
  expect(title().props.value).toBe('Before');

  saving(false);
  await screen.rerender(<EditAbstractScreen conferenceId="conference-1" />);
  await fireEvent.changeText(title(), 'After');
  expect(title().props.value).toBe('After');
});
