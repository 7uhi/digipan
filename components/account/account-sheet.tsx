'use client';

import { useState } from 'react';
import { ArrowLeft, Cloud, Mail, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { sendSignInCode, signOut, syncNow, verifySignInCode, type SyncStatus } from '@/lib/sync';

type Props = { open: boolean; onOpenChange: (open: boolean) => void; status: SyncStatus; online: boolean };

export function AccountSheet({ open, onOpenChange, status, online }: Props) {
  const signedIn = status.email !== null;
  return (
    <BottomSheet open={open} onOpenChange={onOpenChange} title={signedIn ? 'Your account' : 'Sync your pantry'}>
      {signedIn ? (
        <SignedIn status={status} online={online} onDone={() => onOpenChange(false)} />
      ) : (
        <SignIn online={online} />
      )}
    </BottomSheet>
  );
}

function SheetHeading({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="sheet-heading">
      <span className="account-blob" aria-hidden="true">
        <Cloud size={28} strokeWidth={1.8} />
      </span>
      <span>
        <h2>{title}</h2>
        <p>{children}</p>
      </span>
    </div>
  );
}

function SignIn({ online }: { online: boolean }) {
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function run(task: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await task();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  }

  function requestCode(event?: React.FormEvent) {
    event?.preventDefault();
    const address = (sentTo ?? email).trim();
    void run(async () => {
      await sendSignInCode(address);
      setSentTo(address);
      setCode('');
    });
  }

  function confirmCode(event: React.FormEvent) {
    event.preventDefault();
    void run(async () => {
      await verifySignInCode(sentTo!, code.trim());
      toast.success('Signed in. Your pantry is syncing.');
    });
  }

  if (sentTo) {
    return (
      <form className="sheet-form" onSubmit={confirmCode}>
        <SheetHeading title="Check your email">We sent a code to {sentTo}. It can take a minute.</SheetHeading>
        <label className="text-field">
          <span>Sign-in code</span>
          <input
            required
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6,10}"
            maxLength={10}
            placeholder="123456"
            className="code-input"
            autoFocus
          />
        </label>
        {error && (
          <p role="alert" className="form-error">
            {error}
          </p>
        )}
        <button type="submit" className="primary-button" disabled={busy || !online || code.length < 6}>
          {busy ? 'Checking…' : 'Sign in'}
        </button>
        <div className="link-row">
          <button type="button" onClick={() => requestCode()} disabled={busy || !online}>
            Send a new code
          </button>
          <button
            type="button"
            onClick={() => {
              setSentTo(null);
              setError('');
            }}
          >
            <ArrowLeft size={16} aria-hidden="true" />
            Different email
          </button>
        </div>
      </form>
    );
  }

  return (
    <form className="sheet-form" onSubmit={requestCode}>
      <SheetHeading title="Sync your pantry">Back it up and use it on your other devices. No password.</SheetHeading>
      <label className="text-field">
        <span>Email</span>
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          inputMode="email"
          placeholder="you@example.com"
        />
      </label>
      {!online && <p className="help-text">Connect to the internet to sign in. Your pantry still works offline.</p>}
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      <button type="submit" className="primary-button" disabled={busy || !online}>
        <Mail size={20} aria-hidden="true" />
        {busy ? 'Sending…' : 'Email me a code'}
      </button>
      <p className="help-text">Items already on this device are added to your account.</p>
    </form>
  );
}

const PHASE_TEXT: Partial<Record<SyncStatus['phase'], string>> = {
  synced: 'Everything is backed up.',
  syncing: 'Syncing…',
  pending: 'Saving your latest changes…',
  offline: 'You’re offline. Changes are saved on this device and will sync when you reconnect.',
};

function SignedIn({ status, online, onDone }: { status: SyncStatus; online: boolean; onDone: () => void }) {
  const [unsynced, setUnsynced] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  async function leave(force: boolean) {
    setBusy(true);
    try {
      const result = await signOut({ force });
      if (result.ok) {
        onDone();
        toast.success('Signed out. Your pantry is saved in your account.');
      } else {
        setUnsynced(result.unsynced);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="sheet-form">
      <SheetHeading title="Sync is on">{status.email}</SheetHeading>
      <div className={`sync-panel ${status.phase}`} role="status">
        <span className={`status-dot ${status.phase}`} aria-hidden="true" />
        <div>
          <p>{status.phase === 'error' ? status.error : PHASE_TEXT[status.phase]}</p>
          {status.lastSyncedAt && <p className="sync-time">Last synced {formatSyncTime(status.lastSyncedAt)}</p>}
        </div>
      </div>
      <button
        className="primary-button"
        disabled={!online || status.phase === 'syncing'}
        onClick={async () => {
          if (await syncNow()) toast.success('Pantry synced');
        }}
      >
        <RefreshCw size={20} aria-hidden="true" />
        Sync now
      </button>
      {unsynced === null ? (
        <>
          <button className="secondary-button" disabled={busy} onClick={() => leave(false)}>
            Sign out
          </button>
          <p className="help-text">Signing out removes your pantry from this device. It stays in your account.</p>
        </>
      ) : (
        <>
          <p role="alert" className="form-error">
            {unsynced === 1 ? '1 change hasn’t' : `${unsynced} changes haven’t`} synced yet. Signing out now will lose{' '}
            {unsynced === 1 ? 'it' : 'them'}. Try again when you’re online to keep {unsynced === 1 ? 'it' : 'them'}.
          </p>
          <div className="button-pair">
            <button className="secondary-button danger" disabled={busy} onClick={() => leave(true)}>
              Sign out anyway
            </button>
            <button className="secondary-button" disabled={busy} onClick={() => setUnsynced(null)}>
              Stay signed in
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function formatSyncTime(time: number) {
  const date = new Date(time);
  const sameDay = date.toDateString() === new Date().toDateString();
  return sameDay
    ? `at ${date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}`
    : `on ${date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
}
