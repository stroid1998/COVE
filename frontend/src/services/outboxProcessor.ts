/**
 * Outbox Processing Engine
 * Handles offline mutation dispatch, retry management, 401 session pause,
 * and Dead-Letter Queue transitions with zero-loss durability.
 */

export interface OutboxSyncItem {
  id: string;
  userId: string;
  type: 'CREATE' | 'UPDATE' | 'DELETE' | 'TOGGLE';
  taskId?: string;
  clientId?: string;
  payload?: any;
  retryCount?: number;
}

export interface OutboxProcessResult {
  remainingItems: OutboxSyncItem[];
  deadLetters: OutboxSyncItem[];
  banner?: string;
  isPaused: boolean;
}

/**
 * Handles errors for individual outbox items during synchronization.
 * Strictly pauses on 401 Unauthorized without incrementing retry count or dropping items.
 */
export function handleOutboxItemError(
  err: any,
  item: OutboxSyncItem,
  items: OutboxSyncItem[],
  currentIndex: number,
  remainingItems: OutboxSyncItem[],
  deadLetters: OutboxSyncItem[]
): { pause: boolean; banner?: string } {
  if (err?.status === 401) {
    // 401 Unauthorized: token expired. Pause sync queue immediately without dropping
    for (let j = currentIndex; j < items.length; j++) {
      remainingItems.push(items[j]);
    }
    return { pause: true, banner: 'Session expired. Please sign in to resume sync.' };
  } else if (err?.isClientError || (err?.status >= 400 && err?.status < 500)) {
    // 4xx Client Error: increment retry count
    const retries = (item.retryCount || 0) + 1;
    if (retries >= 5) {
      deadLetters.push({ ...item, retryCount: retries });
    } else {
      remainingItems.push({ ...item, retryCount: retries });
    }
    return { pause: false };
  } else {
    // Transient 5xx or network exception: keep queued
    remainingItems.push(item);
    return { pause: false };
  }
}

/**
 * Processes an array of queued outbox items against the backend API.
 */
export async function processOutboxQueue(
  items: OutboxSyncItem[],
  syncFn: (item: OutboxSyncItem) => Promise<boolean>
): Promise<OutboxProcessResult> {
  const remainingItems: OutboxSyncItem[] = [];
  const deadLetters: OutboxSyncItem[] = [];
  let banner: string | undefined;
  let isPaused = false;

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    try {
      const success = await syncFn(item);
      if (!success) {
        remainingItems.push(item);
      }
    } catch (err: any) {
      const outcome = handleOutboxItemError(
        err,
        item,
        items,
        i,
        remainingItems,
        deadLetters
      );
      if (outcome.pause) {
        banner = outcome.banner;
        isPaused = true;
        break;
      }
    }
  }

  return {
    remainingItems,
    deadLetters,
    banner,
    isPaused
  };
}
