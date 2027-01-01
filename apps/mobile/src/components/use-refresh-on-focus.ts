import { useQueryClient } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { useCallback, useRef } from 'react';

/**
 * Screens below the top one, and the tabs, stay mounted. Coming back to one would otherwise show
 * what was true before, such as an unpaid registration that has been paid since.
 */
export function useRefreshOnFocus(): void {
  const queryClient = useQueryClient();
  const isFirst = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (isFirst.current) {
        isFirst.current = false;
        return;
      }
      void queryClient.refetchQueries({ type: 'active', stale: true }, { cancelRefetch: false });
    }, [queryClient]),
  );
}
