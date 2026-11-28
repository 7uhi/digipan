'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { getServerSyncStatus, getSyncStatus, startSync, subscribeSyncStatus } from '@/lib/sync';

export function useSyncStatus() {
  return useSyncExternalStore(subscribeSyncStatus, getSyncStatus, getServerSyncStatus);
}

/** Mount once near the root to keep the pantry synced while the app is open. */
export function SyncEngine() {
  useEffect(() => startSync(), []);
  return null;
}
