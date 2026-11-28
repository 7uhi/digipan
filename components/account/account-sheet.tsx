'use client';

import { useState } from 'react';
import { ArrowLeft, Cloud, Mail, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { sendSignInCode, signOut, syncNow, verifySignInCode, type SyncStatus } from '@/lib/sync';

type Props = { open: boolean; onOpenChange: (open: boolean) => void; status: SyncStatus; online: boolean };

export function AccountSheet({ open, onOpenChange, status, online }: Props) {
  const signedIn = status.email !== null;
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="grocery-sheet">
        {signedIn ? (
          <SignedIn status={status} online={online} onDone={() => onOpenChange(false)} />
        ) : (
          <SignIn online={online} />
        )}
      </SheetContent>
    </Sheet>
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

  return (
    <>
      <SheetHeader>
        <p className="eyebrow">BACK UP YOUR PANTRY</p>
        <SheetTitle className="sheet-title">{sentTo ? 'Check your email' : 'Sync your pantry'}</SheetTitle>
        <SheetDescription>
          {sentTo
            ? `We sent a sign-in code to ${sentTo}. It can take a minute to arrive.`
            : 'Sign in with your email to back up your pantry and use it on your other devices. We’ll email you a code, so there’s no password.'}
        </SheetDescription>
      </SheetHeader>
      {sentTo ? (
        <form className="grocery-form" onSubmit={confirmCode}>
          <label>
            Sign-in code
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
          <button type="submit" className="primary" disabled={busy || !online || code.length < 6}>
            {busy ? 'Checking…' : 'Sign in'}
          </button>
          <div className="account-links">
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
              <ArrowLeft size={15} />
              Use a different email
            </button>
          </div>
        </form>
      ) : (
        <form className="grocery-form" onSubmit={requestCode}>
          <label>
            Email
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
          <button type="submit" className="primary" disabled={busy || !online}>
            <Mail size={18} />
            {busy ? 'Sending…' : 'Email me a code'}
          </button>
          <p className="help-text">
            Items already on this device are added to your account when you sign in.
          </p>
        </form>
      )}
    </>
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
    <>
      <SheetHeader>
        <p className="eyebrow">YOUR ACCOUNT</p>
        <SheetTitle className="sheet-title">Sync is on</SheetTitle>
        <SheetDescription>{status.email}</SheetDescription>
      </SheetHeader>
      <div className="item-details">
        <div className={`sync-panel ${status.phase}`}>
          <Cloud size={18} />
          <div>
            <p>{status.phase === 'error' ? status.error : PHASE_TEXT[status.phase]}</p>
            {status.lastSyncedAt && <p className="sync-time">Last synced {formatSyncTime(status.lastSyncedAt)}</p>}
          </div>
        </div>
        <button
          className="primary"
          disabled={!online || status.phase === 'syncing'}
          onClick={async () => {
            if (await syncNow()) toast.success('Pantry synced');
          }}
        >
          <RefreshCw size={18} />
          Sync now
        </button>
        {unsynced === null ? (
          <div className="detail-actions">
            <button disabled={busy} onClick={() => leave(false)}>
              Sign out
            </button>
            <p className="help-text">Signing out removes your pantry from this device. It stays in your account.</p>
          </div>
        ) : (
          <div className="detail-actions">
            <p role="alert" className="form-error">
              {unsynced === 1 ? '1 change hasn’t' : `${unsynced} changes haven’t`} synced yet. Signing out now will lose{' '}
              {unsynced === 1 ? 'it' : 'them'}. Try again when you’re online to keep {unsynced === 1 ? 'it' : 'them'}.
            </p>
            <button disabled={busy} onClick={() => leave(true)}>
              Sign out anyway
            </button>
            <button disabled={busy} onClick={() => setUnsynced(null)}>
              Stay signed in
            </button>
          </div>
        )}
      </div>
    </>
  );
}

function formatSyncTime(time: number) {
  const date = new Date(time);
  const sameDay = date.toDateString() === new Date().toDateString();
  return sameDay
    ? `at ${date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}`
    : `on ${date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
}
