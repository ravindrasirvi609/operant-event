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
  /** Items that are cards of their own, instead of rows on one surface. */
  cards?: boolean;
}

/** A list of any length: rows on one surface, loading more while scrolling. */
export function QueryList<Item extends { id: string }>({
  query,
  items,
  renderItem,
  header,
  empty,
  cards = false,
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
            borderTopLeftRadius: cards || index === 0 ? radius.lg : 0,
            borderTopRightRadius: cards || index === 0 ? radius.lg : 0,
            borderBottomLeftRadius: cards || index === last ? radius.lg : 0,
            borderBottomRightRadius: cards || index === last ? radius.lg : 0,
            borderCurve: 'continuous',
            overflow: 'hidden',
          }}
        >
          {renderItem(item)}
        </View>
      )}
      ItemSeparatorComponent={cards ? CardGap : RowLine}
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

const CardGap = () => <View style={{ height: spacing.lg }} />;

function RowLine() {
  const theme = useTheme();
  return (
    <View style={{ paddingHorizontal: spacing.lg, backgroundColor: theme.card }}>
      <View style={{ height: 1, backgroundColor: theme.fill }} />
    </View>
  );
}
