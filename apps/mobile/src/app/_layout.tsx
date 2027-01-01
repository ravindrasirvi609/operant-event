import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { useColorScheme } from 'react-native';
import { persistOptions, queryClient, watchDevice } from '@/api/query-client';
import { OrganizationProvider, useOrganization } from '@/session/organization-provider';
import { ScanQueueSender } from '@/session/scan-queue-sender';
import { SessionProvider, useSession } from '@/session/session-provider';
import { isDark, useTheme } from '@/theme';

void SplashScreen.preventAutoHideAsync();

export const unstable_settings = { anchor: '(tabs)' };

export default function RootLayout() {
  useEffect(watchDevice, []);
  return (
    <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
      <SessionProvider>
        <OrganizationProvider>
          <Navigation />
        </OrganizationProvider>
      </SessionProvider>
    </PersistQueryClientProvider>
  );
}

function Navigation() {
  const theme = useTheme();
  const base = isDark(useColorScheme()) ? DarkTheme : DefaultTheme;
  const { status } = useSession();
  const { ready } = useOrganization();
  const isStarting = status === 'loading' || !ready;

  useEffect(() => {
    if (!isStarting) {
      void SplashScreen.hideAsync();
    }
  }, [isStarting]);

  if (isStarting) {
    return null;
  }
  const signedIn = status === 'signedIn';
  return (
    <ThemeProvider
      value={{
        ...base,
        colors: {
          primary: theme.link,
          background: theme.canvas,
          card: theme.background,
          text: theme.text,
          border: theme.border,
          notification: theme.danger,
        },
      }}
    >
      <StatusBar style="auto" />
      {signedIn ? <ScanQueueSender /> : null}
      <Stack screenOptions={{ headerBackButtonDisplayMode: 'minimal' }}>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="(auth)" options={{ headerShown: false }} />
        </Stack.Protected>
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="notifications" options={{ title: 'Notifications' }} />
          <Stack.Screen name="invitations" options={{ title: 'Invitations' }} />
          <Stack.Screen name="devices" options={{ title: 'Signed-in devices' }} />
          <Stack.Screen name="events/[organizationSlug]/[eventSlug]" options={{ title: 'Event' }} />
          <Stack.Screen name="conferences/[conferenceId]/register" options={{ title: 'Register' }} />
          <Stack.Screen name="conferences/[conferenceId]/feedback" options={{ title: 'Feedback' }} />
          <Stack.Screen name="programme/[conferenceId]" options={{ title: 'Programme' }} />
          <Stack.Screen name="registrations/[registrationId]/index" options={{ title: 'Your ticket' }} />
          <Stack.Screen name="registrations/[registrationId]/checkout" options={{ title: 'Payment' }} />
          <Stack.Screen name="orders/[orderId]" options={{ title: 'Payment and invoice' }} />
          <Stack.Screen name="certificates/index" options={{ title: 'Certificates' }} />
          <Stack.Screen name="certificates/[certificateId]" options={{ title: 'Certificate' }} />
          <Stack.Screen name="my-abstracts/new" options={{ title: 'New abstract' }} />
          <Stack.Screen name="my-abstracts/[abstractId]/index" options={{ title: 'Your abstract' }} />
          <Stack.Screen name="my-abstracts/[abstractId]/edit" options={{ title: 'Edit abstract' }} />
          <Stack.Screen name="my-reviews/[assignmentId]" options={{ title: 'Review' }} />
          <Stack.Screen name="manage/[conferenceId]/index" options={{ title: 'Event' }} />
          <Stack.Screen name="manage/[conferenceId]/check-in" options={{ title: 'Check-in' }} />
          <Stack.Screen name="manage/[conferenceId]/registrants" options={{ title: 'Registrants' }} />
          <Stack.Screen name="manage/[conferenceId]/payments/index" options={{ title: 'Payments' }} />
          <Stack.Screen name="manage/[conferenceId]/payments/[orderId]" options={{ title: 'Payment' }} />
          <Stack.Screen name="manage/[conferenceId]/abstracts/index" options={{ title: 'Abstracts' }} />
          <Stack.Screen name="manage/[conferenceId]/abstracts/[abstractId]" options={{ title: 'Abstract' }} />
          <Stack.Screen name="manage/[conferenceId]/sessions" options={{ title: 'Programme' }} />
          <Stack.Screen name="manage/[conferenceId]/certificates" options={{ title: 'Certificates' }} />
        </Stack.Protected>
      </Stack>
    </ThemeProvider>
  );
}
