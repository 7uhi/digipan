// Browser-side pantry store. React subscribes to it with useSyncExternalStore,
// so every tab and every component reads the same saved data. This is the
// layer to replace (or wrap) when the pantry moves to a server database.
import {
  STORAGE_KEY,
  UNIT_PREFERENCES_KEY,
  VIEW_KEY,
  decode,
  readPantryView,
  rememberUnit,
  saveSnapshot,
  type Item,
  type PantryView,
} from './pantry.ts';
import { SYNC_KEY, addDirty, changedIds, readSyncState, writeSyncState } from './sync-core.ts';
import { restoreBackup, type PantryBackup } from './backup.ts';

export type PantrySnapshot =
  | { status: 'loading' }
  | { status: 'ready'; items: Item[]; raw: string | null }
  | { status: 'unreadable' };

const LOADING: PantrySnapshot = { status: 'loading' };
const UNREADABLE: PantrySnapshot = { status: 'unreadable' };
const WATCHED_KEYS = new Set([STORAGE_KEY, VIEW_KEY, UNIT_PREFERENCES_KEY, SYNC_KEY]);

const listeners = new Set<() => void>();
const localChangeListeners = new Set<() => void>();
let cached: { raw: string | null; snapshot: PantrySnapshot } | null = null;

function emit() {
  listeners.forEach((listener) => listener());
}

function onStorage(event: StorageEvent) {
  // key is null when another tab clears all site storage.
  if (event.key === null || WATCHED_KEYS.has(event.key)) emit();
}

/** Subscribe to pantry and preference changes from this tab and other tabs. */
export function subscribeToStorage(listener: () => void) {
  if (listeners.size === 0) window.addEventListener('storage', onStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener('storage', onStorage);
  };
}

export function getServerPantrySnapshot(): PantrySnapshot {
  return LOADING;
}

/** Returns the same object until the saved data changes, as useSyncExternalStore requires. */
export function getPantrySnapshot(): PantrySnapshot {
  let raw: string | null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
  } catch {
    return UNREADABLE;
  }
  if (cached && cached.raw === raw) return cached.snapshot;
  let snapshot: PantrySnapshot;
  try {
    snapshot = { status: 'ready', items: decode(raw), raw };
  } catch {
    // Never overwrite data we cannot read; the UI disables editing instead.
    snapshot = UNREADABLE;
  }
  cached = { raw, snapshot };
  return snapshot;
}

/**
 * Applies a change to the latest saved pantry. Throws a user-facing Error when
 * storage is unreadable, full, or was changed by another tab mid-write.
 *
 * Changes are recorded for upload when this device syncs with an account.
 * Sync itself passes `{ fromSync: true }` so downloaded changes aren't re-uploaded.
 */
export function updatePantry(change: (items: Item[]) => Item[], options: { fromSync?: boolean } = {}): Item[] {
  const snapshot = getPantrySnapshot();
  if (snapshot.status !== 'ready') throw new Error('Pantry storage is unavailable.');
  const next = change(snapshot.items);
  try {
    saveSnapshot(localStorage, snapshot.raw, next);
  } catch (error) {
    emit();
    if (error instanceof Error && /another window/.test(error.message)) throw error;
    throw new Error('Could not save your changes. Check available browser storage and try again. Your previous pantry is unchanged.');
  }
  if (!options.fromSync) recordChanges(snapshot.items, next);
  emit();
  if (!options.fromSync) localChangeListeners.forEach((listener) => listener());
  return next;
}

function recordChanges(before: Item[], after: Item[]) {
  try {
    const state = readSyncState(localStorage);
    if (!state.userId) return; // Not linked to an account: nothing to upload.
    const ids = changedIds(before, after);
    if (ids.length) writeSyncState(localStorage, { ...state, dirty: addDirty(state.dirty, ids) });
  } catch {
    // The pantry itself saved; sync will re-upload everything after the next sign-in.
  }
}

/** Notifies when this tab changes the pantry (not sync, not other tabs). */
export function onLocalPantryChange(listener: () => void) {
  localChangeListeners.add(listener);
  return () => {
    localChangeListeners.delete(listener);
  };
}

/** Notifies listeners after sync bookkeeping changes outside updatePantry. */
export function notifyStorageChanged() {
  emit();
}

/** Replacing a device-only pantry must not schedule an account upload. */
export function restoreLocalBackup(expectedRaw: string | null, backup: PantryBackup) {
  if (getPantrySnapshot().status !== 'ready') throw new Error('Pantry storage is unavailable.');
  try {
    return restoreBackup(localStorage, expectedRaw, backup);
  } finally {
    emit();
  }
}

/** Saves a unit preference; returns false if this device could not store it. */
export function rememberItemUnit(item: Item): boolean {
  try {
    rememberUnit(localStorage, item.name, item.unit);
    return true;
  } catch {
    return false;
  }
}

export function getViewSnapshot(): PantryView {
  try {
    return readPantryView(localStorage);
  } catch {
    return 'list';
  }
}

export function getServerViewSnapshot(): PantryView {
  return 'list';
}

/** Returns false if the preference could not be stored on this device. */
export function saveView(view: PantryView): boolean {
  try {
    localStorage.setItem(VIEW_KEY, view);
    emit();
    return true;
  } catch {
    return false;
  }
}
