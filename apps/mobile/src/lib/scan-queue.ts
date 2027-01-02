import { ApiError } from '@/api/errors';
import type { CheckinInput } from '@/api/types';
import { storage as deviceStorage } from './storage';

export interface QueuedScan {
  /** Who scanned it: never sent in somebody else's name. */
  userId: string;
  organizationId: string;
  input: CheckinInput;
  scannedAt: string;
}

export interface RejectedScan extends QueuedScan {
  reason: string;
}

interface State {
  waiting: readonly QueuedScan[];
  /** Turned down by the server once it was reached, for a person to sort out. */
  rejected: readonly RejectedScan[];
}

const KEY = 'check-in-scans';
const EMPTY: State = { waiting: [], rejected: [] };

/** A refusal is final. A bad connection, an ended session, a busy or a broken server is not. */
const isFinal = (error: unknown): error is ApiError =>
  error instanceof ApiError &&
  error.status >= 400 &&
  error.status < 500 &&
  ![401, 408, 429].includes(error.status);

/**
 * Check-ins made without a connection, kept on the device until they are sent.
 * Sending one twice is safe: the API answers a repeated check-in with the first one.
 */
export class ScanQueue {
  private state = EMPTY;
  private loading: Promise<void> | null = null;
  private sending: Promise<void> | null = null;
  private listeners = new Set<() => void>();

  constructor(private readonly storage: Pick<typeof deviceStorage, 'get' | 'set'> = deviceStorage) {}

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };
  snapshot = () => this.state;

  load = (): Promise<void> => {
    this.loading ??= this.storage.get(KEY).then((saved) => {
      if (saved) {
        this.state = JSON.parse(saved) as State;
        this.announce();
      }
    });
    return this.loading;
  };

  async add(scan: QueuedScan): Promise<void> {
    await this.load();
    await this.update({ ...this.state, waiting: [...this.state.waiting, scan] });
  }

  async dismissRejected(userId: string): Promise<void> {
    await this.load();
    await this.update({
      ...this.state,
      rejected: this.state.rejected.filter((scan) => scan.userId !== userId),
    });
  }

  async forget(userId: string): Promise<void> {
    await this.load();
    const others = (scan: QueuedScan) => scan.userId !== userId;
    await this.update({
      waiting: this.state.waiting.filter(others),
      rejected: this.state.rejected.filter(others),
    });
  }

  /** Sends this person's scans in order, and stops at the first one that has to wait longer. */
  flush(userId: string, send: (scan: QueuedScan) => Promise<unknown>): Promise<void> {
    this.sending ??= this.sendAll(userId, send).finally(() => {
      this.sending = null;
    });
    return this.sending;
  }

  private async sendAll(userId: string, send: (scan: QueuedScan) => Promise<unknown>): Promise<void> {
    await this.load();
    for (;;) {
      const scan = this.state.waiting.find((waiting) => waiting.userId === userId);
      if (!scan) {
        return;
      }
      let rejected: RejectedScan[] = [];
      try {
        await send(scan);
      } catch (error) {
        if (!isFinal(error)) {
          return;
        }
        rejected = [{ ...scan, reason: error.message }];
      }
      // More may have been added while this one was on its way, so start from what is there now.
      await this.update({
        waiting: this.state.waiting.filter((waiting) => waiting !== scan),
        rejected: [...this.state.rejected, ...rejected],
      });
    }
  }

  private async update(next: State): Promise<void> {
    this.state = next;
    this.announce();
    await this.storage.set(KEY, JSON.stringify(next));
  }

  private announce() {
    this.listeners.forEach((listener) => listener());
  }
}

export const scanQueue = new ScanQueue();
