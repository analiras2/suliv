import { offlineCache } from '@/lib/offline-cache';

const SYNC_QUEUE_CACHE_KEY = 'cache:sync-queue';

export type SyncActionType =
  | 'analytics_batch'
  | 'favorite_add'
  | 'favorite_remove'
  | 'draft_upsert';

export interface QueuedAction {
  idempotencyKey: string;
  actionType: SyncActionType;
  payload: unknown;
  occurredAt: string;
}

export interface SyncQueue {
  enqueue(action: QueuedAction): void;
  // The queue is shared by features with different endpoints, so every caller must name
  // the action types it knows how to send.
  flush(actionTypes: SyncActionType[], send: (action: QueuedAction) => Promise<void>): Promise<void>;
}

function readQueue(): QueuedAction[] {
  return offlineCache.get<QueuedAction[]>(SYNC_QUEUE_CACHE_KEY) ?? [];
}

function writeQueue(queue: QueuedAction[]): void {
  offlineCache.set(SYNC_QUEUE_CACHE_KEY, queue);
}

// Re-reads the queue around every send, so actions enqueued meanwhile are never overwritten.
async function drain(
  actionTypes: SyncActionType[],
  send: (action: QueuedAction) => Promise<void>,
): Promise<void> {
  const findNext = () => readQueue().find((action) => actionTypes.includes(action.actionType));

  for (let next = findNext(); next; next = findNext()) {
    try {
      await send(next);
    } catch {
      return;
    }
    const sentKey = next.idempotencyKey;
    writeQueue(readQueue().filter((action) => action.idempotencyKey !== sentKey));
  }
}

// Flushes run one at a time: overlapping ones would send the same action twice.
let lastFlush: Promise<void> = Promise.resolve();

export const syncQueue: SyncQueue = {
  enqueue(action: QueuedAction): void {
    const queue = readQueue();
    queue.push(action);
    writeQueue(queue);
  },

  flush(actionTypes, send): Promise<void> {
    const currentFlush = lastFlush.then(() => drain(actionTypes, send));
    lastFlush = currentFlush.catch(() => undefined);
    return currentFlush;
  },
};
