import { fireEvent, render, screen } from '@testing-library/react-native';
import { openBrowserAsync } from 'expo-web-browser';
import { LegalLinks } from './legal-links';

jest.mock('expo-web-browser', () => ({ openBrowserAsync: jest.fn(async () => undefined) }));

describe('LegalLinks', () => {
  it.each([
    ['Privacy policy', 'https://event.opf.org.in/privacy'],
    ['Terms of use', 'https://event.opf.org.in/terms'],
  ])('opens the %s', async (title, address) => {
    await render(<LegalLinks />);
    await fireEvent.press(screen.getByRole('button', { name: title }));
    expect(openBrowserAsync).toHaveBeenCalledWith(address);
  });
});
