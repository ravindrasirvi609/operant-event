import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { focusManager, onlineManager, QueryClient, type Query } from '@tanstack/react-query';
import { addNetworkStateListener, getNetworkStateAsync } from 'expo-network';
import { AppState, Platform } from 'react-native';
import { storage } from '@/lib/storage';
import { ApiError } from './errors';

const DAY = 86_400_000;
/** Long enough to travel to an event with the ticket saved. */
export const KEEP_OFFLINE_FOR = 30 * DAY;
const CACHE_KEY = 'saved-data';

/** Put on queries whose last answer has to open without a connection. */
export const OFFLINE = { meta: { offline: true }, gcTime: KEEP_OFFLINE_FOR } as const;

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // A refusal stays a refusal. Only a bad connection or server is worth another try.
      retry: (failures, error) =>
        failures < 2 && error instanceof ApiError && (error.status === 0 || error.status >= 500),
    },
    // Otherwise a change made without a connection would wait silently instead of failing.
    mutations: { networkMode: 'always' },
  },
});

export const persistOptions = {
  persister: createAsyncStoragePersister({
    key: CACHE_KEY,
    storage: { getItem: storage.get, setItem: storage.set, removeItem: storage.remove },
  }),
  maxAge: KEEP_OFFLINE_FOR,
  buster: '1',
  dehydrateOptions: {
    shouldDehydrateQuery: (query: Query) => query.meta?.offline === true && query.state.status === 'success',
    shouldDehydrateMutation: () => false,
  },
};

/** Removes everything the last person could see. */
export async function forgetData(): Promise<void> {
  queryClient.clear();
  await storage.remove(CACHE_KEY);
}

/** Tells the query client about the connection, and refreshes screens when the app is opened again. */
export function watchDevice(): () => void {
  const report = ({ isConnected }: { isConnected?: boolean }) =>
    onlineManager.setOnline(isConnected !== false);
  void getNetworkStateAsync().then(report, () => undefined);
  const network = addNetworkStateListener(report);
  const app = AppState.addEventListener('change', (state) => {
    if (Platform.OS !== 'web') {
      focusManager.setFocused(state === 'active');
    }
  });
  return () => {
    network.remove();
    app.remove();
  };
}
