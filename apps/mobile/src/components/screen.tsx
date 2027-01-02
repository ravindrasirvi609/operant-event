import { HeaderHeightContext } from 'expo-router/react-navigation';
import { use, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, RefreshControl, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { spacing, useTheme } from '@/theme';

/** Pull to refresh that spins only for the person's own pull, not for every refresh in the background. */
export function useRefreshControl(refresh: (() => Promise<unknown>) | undefined) {
  const theme = useTheme();
  const [pulled, setPulled] = useState(false);
  if (!refresh) {
    return undefined;
  }
  return (
    <RefreshControl
      refreshing={pulled}
      tintColor={theme.muted}
      colors={[theme.brand]}
      progressBackgroundColor={theme.card}
      onRefresh={() => {
        setPulled(true);
        void refresh().finally(() => setPulled(false));
      }}
    />
  );
}

/** Space around a screen's content. iPhones add the safe area themselves. */
export function useScreenPadding() {
  const { bottom } = useSafeAreaInsets();
  return {
    padding: spacing.lg,
    paddingBottom: spacing.xxl + (Platform.OS === 'ios' ? 0 : bottom),
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
  } as const;
}

/** A scrolling screen whose fields stay above the keyboard. */
export function Screen({ children, onRefresh }: { children: ReactNode; onRefresh?: () => Promise<unknown> }) {
  const theme = useTheme();
  const padding = useScreenPadding();
  const headerHeight = use(HeaderHeightContext) ?? 0;
  const refreshControl = useRefreshControl(onRefresh);
  const content = (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.canvas }}
      contentContainerStyle={[padding, { gap: spacing.xl }]}
      contentInsetAdjustmentBehavior="automatic"
      automaticallyAdjustKeyboardInsets
      keyboardDismissMode="interactive"
      keyboardShouldPersistTaps="handled"
      refreshControl={refreshControl}
    >
      {children}
    </ScrollView>
  );
  // iPhones move the scroll view themselves (automaticallyAdjustKeyboardInsets).
  return Platform.OS === 'android' ? (
    <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={headerHeight} style={{ flex: 1 }}>
      {content}
    </KeyboardAvoidingView>
  ) : (
    content
  );
}
