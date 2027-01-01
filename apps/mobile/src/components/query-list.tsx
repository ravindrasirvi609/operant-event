import type { ReactElement, ReactNode } from 'react';
import { FlatList, View } from 'react-native';
import { radius, spacing, useTheme } from '@/theme';
import { Loading, queryFallback, StaleNotice, type Query } from './query-view';
import { useRefreshControl, useScreenPadding } from './screen';
import { useRefreshOnFocus } from './use-refresh-on-focus';

interface QueryListProps<Item> {
  query: Query & { hasNextPage?: boolean; isFetchingNextPage?: boolean; fetchNextPage?(): unknown };
  /** undefined until there is an answer. */
  items: Item[] | undefined;
  renderItem(item: Item): ReactElement;
  /** Search and filters, which stay while the list changes. */
  header?: ReactNode;
  empty: ReactElement;
}

/** A list of any length: rows on one surface, loading more while scrolling. */
export function QueryList<Item extends { id: string }>({
  query,
  items,
  renderItem,
  header,
  empty,
}: QueryListProps<Item>) {
  const theme = useTheme();
  const padding = useScreenPadding();
  const refreshControl = useRefreshControl(query.refetch);
  useRefreshOnFocus();
  const last = (items?.length ?? 0) - 1;
  return (
    <FlatList
      data={items ?? []}
      keyExtractor={({ id }) => id}
      renderItem={({ item, index }) => (
        <View
          style={{
            backgroundColor: theme.card,
            borderColor: theme.border,
            borderWidth: 1,
            borderTopWidth: index === 0 ? 1 : 0,
            borderTopLeftRadius: index === 0 ? radius.md : 0,
            borderTopRightRadius: index === 0 ? radius.md : 0,
            borderBottomLeftRadius: index === last ? radius.md : 0,
            borderBottomRightRadius: index === last ? radius.md : 0,
            borderCurve: 'continuous',
            overflow: 'hidden',
          }}
        >
          {renderItem(item)}
        </View>
      )}
      // An element, not a component: a component would be made anew on each render and drop the keyboard.
      ListHeaderComponent={
        <View style={{ gap: spacing.md }}>
          {header}
          {items ? <StaleNotice query={query} /> : null}
        </View>
      }
      ListEmptyComponent={items ? empty : <>{queryFallback(query)}</>}
      ListFooterComponent={query.isFetchingNextPage ? <Loading /> : undefined}
      onEndReached={() => {
        if (query.hasNextPage && !query.isFetchingNextPage) {
          query.fetchNextPage?.();
        }
      }}
      refreshControl={refreshControl}
      style={{ flex: 1, backgroundColor: theme.canvas }}
      contentContainerStyle={padding}
      ListHeaderComponentStyle={{ paddingBottom: header ? spacing.lg : 0 }}
      contentInsetAdjustmentBehavior="automatic"
      keyboardDismissMode="on-drag"
      keyboardShouldPersistTaps="handled"
    />
  );
}
