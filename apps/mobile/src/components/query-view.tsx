import type { ReactNode } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { errorMessage, isOffline } from '@/api/errors';
import { spacing, useTheme } from '@/theme';
import { Button } from './button';
import { EmptyState } from './empty-state';
import { Notice } from './notice';
import { Screen } from './screen';
import { useRefreshOnFocus } from './use-refresh-on-focus';

/** The parts of a query these views need, so that lists and pages both fit. */
export interface Query {
  error: Error | null;
  isPending: boolean;
  fetchStatus: 'fetching' | 'paused' | 'idle';
  refetch(): Promise<unknown>;
}

export function Loading() {
  const theme = useTheme();
  return (
    <View style={{ paddingVertical: spacing.xxl }}>
      <ActivityIndicator accessibilityLabel="Loading" color={theme.muted} />
    </View>
  );
}

/** Loading, or why there is nothing to show. Null once there is an answer. */
export function queryFallback({ error, isPending, fetchStatus, refetch }: Query): ReactNode {
  if (!isPending && !error) {
    return null;
  }
  const noConnection = fetchStatus === 'paused' || isOffline(error);
  if (!error && !noConnection) {
    return <Loading />;
  }
  return (
    <EmptyState
      icon={noConnection ? 'offline' : 'warning'}
      title={noConnection ? "You're offline" : "This didn't load"}
      action={<Button title="Try again" variant="secondary" onPress={() => void refetch()} />}
    >
      {noConnection ? 'Connect to the internet to open this screen.' : errorMessage(error)}
    </EmptyState>
  );
}

/** Shown above an answer saved earlier that could not be refreshed. */
export function StaleNotice({ query }: { query: Query }) {
  const noConnection = query.fetchStatus === 'paused' || isOffline(query.error);
  if (!query.error && !noConnection) {
    return null;
  }
  return (
    <Notice tone="warning" icon={noConnection ? 'offline' : 'warning'}>
      {noConnection ? "You're offline. This is what was saved last." : "This couldn't be refreshed just now."}
    </Notice>
  );
}

/** A screen about one answer from the API: loading, failed, out of date or ready. */
export function QueryScreen<T>({
  query,
  refresh = query.refetch,
  header,
  children,
}: {
  query: Query & { data: T | undefined };
  /** When pulling down should refresh more than this one answer. */
  refresh?: () => Promise<unknown>;
  /** What stays while the answer is loading or missing. */
  header?: ReactNode;
  children: (data: T) => ReactNode;
}) {
  useRefreshOnFocus();
  return (
    <Screen onRefresh={refresh}>
      {header}
      {query.data === undefined ? (
        queryFallback(query)
      ) : (
        <>
          <StaleNotice query={query} />
          {children(query.data)}
        </>
      )}
    </Screen>
  );
}
