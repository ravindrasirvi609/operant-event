import { onlineManager, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useMe } from '@/api/account';
import { sendCheckin } from '@/api/organizer';
import { scanQueue } from '@/lib/scan-queue';

const RETRY_MS = 30_000;

/** Sends saved check-ins as soon as there is a connection, on whatever screen the person is. */
export function ScanQueueSender() {
  const userId = useMe().data?.id;
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!userId) {
      return;
    }
    const waiting = () => scanQueue.snapshot().waiting.filter((scan) => scan.userId === userId).length;
    const flush = async () => {
      await scanQueue.load();
      const before = waiting();
      if (!before || !onlineManager.isOnline()) {
        return;
      }
      await scanQueue.flush(userId, ({ organizationId, input }) => sendCheckin(organizationId, input));
      if (waiting() < before) {
        await queryClient.invalidateQueries({ queryKey: ['organizer'] });
      }
    };
    void flush();
    // Being connected to wifi says little about reaching the server, so it is also tried now and then.
    const timer = setInterval(() => void flush(), RETRY_MS);
    const stopWatching = onlineManager.subscribe(() => void flush());
    const app = AppState.addEventListener('change', (state) => state === 'active' && void flush());
    return () => {
      clearInterval(timer);
      stopWatching();
      app.remove();
    };
  }, [userId, queryClient]);

  return null;
}
