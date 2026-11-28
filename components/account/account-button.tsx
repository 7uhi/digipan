'use client';

import { useState } from 'react';
import { UserRound } from 'lucide-react';
import { ConnectionStatus, useOnline } from '@/components/pwa/connection-status';
import { useSyncStatus } from '@/hooks/use-sync';
import type { SyncPhase } from '@/lib/sync';
import { AccountSheet } from './account-sheet';

const LABELS: Record<SyncPhase, { text: string; tone: string }> = {
  disabled: { text: '', tone: 'ok' },
  starting: { text: '', tone: 'idle' },
  'signed-out': { text: 'Sign in to sync', tone: 'idle' },
  syncing: { text: 'syncing', tone: 'busy' },
  pending: { text: 'syncing', tone: 'busy' },
  synced: { text: 'synced', tone: 'ok' },
  offline: { text: 'offline', tone: 'idle' },
  error: { text: 'sync paused', tone: 'warn' },
};

/** Header controls: the offline indicator, sync status, and the way into signing in or out. */
export function AccountButton() {
  const status = useSyncStatus();
  const online = useOnline();
  const [open, setOpen] = useState(false);

  // Without Supabase configured, the header only shows connectivity.
  if (status.phase === 'disabled' || status.phase === 'starting') {
    return (
      <div className="header-actions">
        <ConnectionStatus online={online} />
      </div>
    );
  }

  // Offline, the compact account button leaves room for the Offline pill.
  const signedOut = status.phase === 'signed-out' && online;
  const label = status.phase === 'signed-out' && !online ? LABELS.offline : LABELS[status.phase];
  return (
    <div className="header-actions">
      <ConnectionStatus online={online} />
      {signedOut ? (
        <button className="sign-in-pill" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-label={label.text}>
          <UserRound size={18} aria-hidden="true" />
          Sign in
        </button>
      ) : (
        <button
          className="account-button"
          onClick={() => setOpen(true)}
          aria-haspopup="dialog"
          aria-label={`Account, ${label.text}`}
          title={`Account, ${label.text}`}
        >
          <UserRound size={22} aria-hidden="true" />
          <span className={`status-dot ${label.tone}`} aria-hidden="true" />
        </button>
      )}
      <AccountSheet open={open} onOpenChange={setOpen} status={status} online={online} />
    </div>
  );
}
