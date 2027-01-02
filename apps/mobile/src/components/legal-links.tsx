import { openBrowserAsync } from 'expo-web-browser';
import { View } from 'react-native';
import { Button } from './button';

/** The published pages. The stores ask for the privacy policy to be reachable inside the app. */
const PAGES = [
  ['Privacy policy', 'https://event.opf.org.in/privacy'],
  ['Terms of use', 'https://event.opf.org.in/terms'],
] as const;

export function LegalLinks() {
  return (
    <View>
      {PAGES.map(([title, address]) => (
        <Button
          key={address}
          title={title}
          variant="plain"
          onPress={() => void openBrowserAsync(address).catch(() => undefined)}
        />
      ))}
    </View>
  );
}
