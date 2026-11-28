// Keeps the device's pantry in sync with the signed-in account.
// The device copy stays the source of truth for the UI, so the app works the
// same offline; this module uploads local changes and downloads remote ones.
import type { AuthChangeEvent, AuthError, Session, SupabaseClient } from '@supabase/supabase-js';
import { getPantrySnapshot, notifyStorageChanged, onLocalPantryChange, subscribeToStorage, updatePantry } from './pantry-store';
import { getSupabase, syncConfigured } from './supabase';
import {
  EMPTY_SYNC_STATE,
  applyPull,
  changedIds,
  nextCursor,
  planPush,
  pullFrom,
  readSyncState,
  settleDirty,
  writeSyncState,
  type RemoteRow,
  type SyncState,
} from './sync-core';

const TABLE = 'pantry_items';
const COLUMNS = 'id,name,quantity,unit,location,purchased_on,estimated_on,deleted_at,updated_at';
const PAGE_SIZE = 500;
const AFTER_CHANGE_MS = 800;
const PERIODIC_MS = 60_000;

export type SyncPhase =
  | 'disabled' // Supabase isn't configured for this build
  | 'starting' // checking for a saved sign-in
  | 'signed-out'
  | 'syncing'
  | 'synced'
  | 'pending' // local changes waiting to upload
  | 'offline'
  | 'error';

export type SyncStatus = {
  phase: SyncPhase;
  email: string | null;
  lastSyncedAt: number | null;
  pendingCount: number;
  error: string | null;
};

const DISABLED: SyncStatus = { phase: 'disabled', email: null, lastSyncedAt: null, pendingCount: 0, error: null };

let started = false;
let authReady = false;
let session: Session | null = null;
let syncing = false;
let rerun = false;
let online = true;
let lastError: string | null = null;
let timer = 0;
let status: SyncStatus = DISABLED;
const statusListeners = new Set<() => void>();

// ---- status, for React (useSyncExternalStore)

function readState(): SyncState {
  try {
    return readSyncState(localStorage);
  } catch {
    return EMPTY_SYNC_STATE;
  }
}

function computeStatus(): SyncStatus {
  if (!syncConfigured) return DISABLED;
  const state = readState();
  const base = { email: null, lastSyncedAt: null, pendingCount: 0, error: null };
  if (!authReady) return { ...base, phase: 'starting' };
  if (!session) return { ...base, phase: 'signed-out' };
  const phase: SyncPhase = syncing
    ? 'syncing'
    : !online
      ? 'offline'
      : lastError
        ? 'error'
        : state.dirty.length
          ? 'pending'
          : 'synced';
  return {
    phase,
    email: session.user.email ?? null,
    lastSyncedAt: state.lastSyncedAt,
    pendingCount: state.dirty.length,
    error: lastError,
  };
}

function refreshStatus() {
  const next = computeStatus();
  if (JSON.stringify(next) === JSON.stringify(status)) return;
  status = next;
  statusListeners.forEach((listener) => listener());
}

export function subscribeSyncStatus(listener: () => void) {
  statusListeners.add(listener);
  return () => {
    statusListeners.delete(listener);
  };
}

export function getSyncStatus() {
  return status;
}

export function getServerSyncStatus() {
  return DISABLED;
}

// ---- lifecycle

/** Starts sync for this tab. Safe to call more than once. */
export function startSync() {
  if (started) return;
  started = true;
  const supabase = getSupabase();
  if (!supabase) return refreshStatus();
  online = navigator.onLine;
  refreshStatus();

  subscribeToStorage(refreshStatus);
  supabase.auth.onAuthStateChange((event, next) => {
    // Supabase advises not to await its own calls inside this callback.
    window.setTimeout(() => handleAuth(event, next), 0);
  });
  onLocalPantryChange(() => schedule(AFTER_CHANGE_MS));
  window.addEventListener('online', () => {
    online = true;
    refreshStatus();
    schedule(0);
  });
  window.addEventListener('offline', () => {
    online = false;
    refreshStatus();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') schedule(0);
  });
  window.setInterval(() => {
    if (document.visibilityState === 'visible') schedule(0);
  }, PERIODIC_MS);
}

function handleAuth(event: AuthChangeEvent, next: Session | null) {
  authReady = true;
  const previousUser = session?.user.id;
  session = next;
  if (!next) {
    lastError = null;
    refreshStatus();
    return;
  }
  const accountChanged = previousUser !== next.user.id;
  if (accountChanged) linkAccount(next.user.id);
  refreshStatus();
  if (accountChanged || event === 'SIGNED_IN') schedule(0);
}

/** Ties this device's pantry to the signed-in account. */
function linkAccount(userId: string) {
  try {
    const state = readSyncState(localStorage);
    if (state.userId === userId) return;
    if (state.userId) {
      // This device's pantry belongs to a different account: never mix them.
      updatePantry(() => [], { fromSync: true });
      writeSyncState(localStorage, { ...EMPTY_SYNC_STATE, userId });
    } else {
      // First sign-in on this device: upload what's already here.
      const snapshot = getPantrySnapshot();
      const ids = snapshot.status === 'ready' ? snapshot.items.map((item) => item.id) : [];
      writeSyncState(localStorage, { ...EMPTY_SYNC_STATE, userId, dirty: ids });
    }
    notifyStorageChanged();
  } catch {
    lastError = 'This device could not prepare your pantry for syncing.';
  }
}

function schedule(delay: number) {
  window.clearTimeout(timer);
  timer = window.setTimeout(() => void syncNow(), delay);
}

// ---- syncing

/** Uploads local changes, then downloads remote ones. Returns whether it finished. */
export async function syncNow(): Promise<boolean> {
  const supabase = getSupabase();
  if (!supabase || !session) return false;
  if (!navigator.onLine) {
    online = false;
    refreshStatus();
    return false;
  }
  if (syncing) {
    rerun = true;
    return false;
  }
  syncing = true;
  refreshStatus();
  const userId = session.user.id;
  try {
    await withLock(() => runSync(supabase, userId));
    lastError = null;
    return true;
  } catch (error) {
    lastError = describeSyncError(error);
    return false;
  } finally {
    syncing = false;
    refreshStatus();
    if (rerun) {
      rerun = false;
      schedule(0);
    }
  }
}

/** Lets only one tab sync at a time, where the browser supports it. */
async function withLock(task: () => Promise<void>) {
  if (typeof navigator !== 'undefined' && navigator.locks) {
    await navigator.locks.request('digipan-sync', task);
  } else {
    await task();
  }
}

async function runSync(supabase: SupabaseClient, userId: string) {
  // Push.
  const before = readSyncState(localStorage);
  if (before.userId !== userId) return; // signed out or switched accounts meanwhile
  const snapshot = getPantrySnapshot();
  if (snapshot.status !== 'ready') throw new Error('Your saved pantry could not be read, so it was not synced.');
  const plan = planPush(snapshot.items, before.dirty, userId);
  for (let i = 0; i < plan.upserts.length; i += PAGE_SIZE) {
    const { error } = await supabase.from(TABLE).upsert(plan.upserts.slice(i, i + PAGE_SIZE), { onConflict: 'user_id,id' });
    if (error) throw error;
  }
  if (plan.deletes.length) {
    const { error } = await supabase
      .from(TABLE)
      .update({ deleted_at: new Date().toISOString() })
      .eq('user_id', userId)
      .in('id', plan.deletes);
    if (error) throw error;
  }
  const afterPush = readSyncState(localStorage);
  if (afterPush.userId !== userId) return;
  const latest = getPantrySnapshot();
  const latestItems = latest.status === 'ready' ? latest.items : snapshot.items;
  writeSyncState(localStorage, { ...afterPush, dirty: settleDirty(latestItems, afterPush.dirty, plan.sent) });

  // Pull.
  const rows = await pullRows(supabase, afterPush.cursor);
  const beforeApply = readSyncState(localStorage);
  if (beforeApply.userId !== userId) return;
  const current = getPantrySnapshot();
  if (current.status !== 'ready') throw new Error('Your saved pantry could not be read, so it was not synced.');
  if (changedIds(current.items, applyPull(current.items, beforeApply.dirty, rows)).length) {
    updatePantry((items) => applyPull(items, readSyncState(localStorage).dirty, rows), { fromSync: true });
  }
  writeSyncState(localStorage, {
    ...readSyncState(localStorage),
    cursor: nextCursor(rows, beforeApply.cursor),
    lastSyncedAt: Date.now(),
  });
  notifyStorageChanged();
}

async function pullRows(supabase: SupabaseClient, cursor: string | null): Promise<RemoteRow[]> {
  const from = pullFrom(cursor);
  const rows: RemoteRow[] = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    let query = supabase
      .from(TABLE)
      .select(COLUMNS)
      .order('updated_at')
      .order('id')
      .range(offset, offset + PAGE_SIZE - 1);
    // A first sync only needs items that still exist.
    query = from ? query.gt('updated_at', from) : query.is('deleted_at', null);
    const { data, error } = await query;
    if (error) throw error;
    rows.push(...(data as RemoteRow[]));
    if (data.length < PAGE_SIZE) return rows;
  }
}

function describeSyncError(error: unknown): string {
  if (!navigator.onLine) return 'You’re offline. Changes will sync when you reconnect.';
  const message = error instanceof Error ? error.message : typeof error === 'object' && error && 'message' in error ? String(error.message) : '';
  const code = typeof error === 'object' && error && 'code' in error ? String(error.code) : '';
  if (code === '42P01' || code === 'PGRST205') return 'The DigiPan database isn’t set up yet. Run the setup SQL in Supabase.';
  if (/fetch|network/i.test(message)) return 'Couldn’t reach the sync server. Changes are saved on this device.';
  return message ? `Sync failed: ${message}` : 'Sync failed. Changes are saved on this device.';
}

// ---- sign in and out

function describeAuthError(error: AuthError): string {
  if (error.status === 429 || /rate limit/i.test(error.message)) {
    return 'Too many codes requested. Wait a few minutes, then try again.';
  }
  if (error.code === 'otp_expired' || /expired|invalid/i.test(error.message)) {
    return 'That code is wrong or has expired. Check the newest email, or send a new code.';
  }
  return error.message;
}

/** Emails a one-time sign-in code. Creates the account on first use. */
export async function sendSignInCode(email: string) {
  const supabase = getSupabase();
  if (!supabase) throw new Error('Sync isn’t set up for this app.');
  const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
  if (error) throw new Error(describeAuthError(error));
}

export async function verifySignInCode(email: string, code: string) {
  const supabase = getSupabase();
  if (!supabase) throw new Error('Sync isn’t set up for this app.');
  const { error } = await supabase.auth.verifyOtp({ email, token: code, type: 'email' });
  if (error) throw new Error(describeAuthError(error));
}

/**
 * Signs out and removes the account's pantry from this device (it stays in the
 * account). If changes haven't uploaded, returns how many unless `force` is set.
 */
export async function signOut({ force = false } = {}): Promise<{ ok: true } | { ok: false; unsynced: number }> {
  const supabase = getSupabase();
  if (!supabase) return { ok: true };
  if (!force && readState().dirty.length) {
    await syncNow();
    const unsynced = readState().dirty.length;
    if (unsynced) return { ok: false, unsynced };
  }
  try {
    updatePantry(() => [], { fromSync: true });
  } catch {
    // Unreadable saved data is left alone, as everywhere else in the app.
  }
  writeSyncState(localStorage, EMPTY_SYNC_STATE);
  notifyStorageChanged();
  // 'local' keeps the account signed in on the person's other devices.
  await supabase.auth.signOut({ scope: 'local' });
  return { ok: true };
}
