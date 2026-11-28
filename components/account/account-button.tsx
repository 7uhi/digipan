'use client';

import { useState, useSyncExternalStore } from 'react';
import { ConnectionStatus, subscribeToConnection } from '@/components/pwa/connection-status';
import { useSyncStatus } from '@/hooks/use-sync';
import type { SyncPhase } from '@/lib/sync';
import { AccountSheet } from './account-sheet';

const LABELS: Record<SyncPhase, { text: string; tone: string; extra?: string }> = {
  disabled: { text: 'My kitchen', tone: 'ok' },
  starting: { text: 'My kitchen', tone: 'idle' },
  'signed-out': { text: 'Sign in', extra: ' to sync', tone: 'idle' },
  syncing: { text: 'Syncing…', tone: 'busy' },
  pending: { text: 'Syncing…', tone: 'busy' },
  synced: { text: 'Synced', tone: 'ok' },
  offline: { text: 'Offline', tone: 'idle' },
  error: { text: 'Sync paused', tone: 'warn' },
};

/** Header control: sync status, and the way into signing in or out. */
export function AccountButton() {
  const status = useSyncStatus();
  const online = useSyncExternalStore(subscribeToConnection, () => navigator.onLine, () => true);
  const [open, setOpen] = useState(false);

  // Without Supabase configured, the header just shows connectivity.
  if (status.phase === 'disabled' || status.phase === 'starting') return <ConnectionStatus />;

  const label = status.phase === 'signed-out' && !online ? LABELS.offline : LABELS[status.phase];
  return (
    <>
      <button className="account-button" onClick={() => setOpen(true)} aria-haspopup="dialog">
        <span className={`status-dot ${label.tone}`} aria-hidden="true" />
        <span>
          {label.text}
          {label.extra && <span className="label-extra">{label.extra}</span>}
        </span>
      </button>
      <AccountSheet open={open} onOpenChange={setOpen} status={status} online={online} />
    </>
  );
}
