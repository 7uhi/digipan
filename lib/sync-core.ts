// Pure sync logic, separate from the network and React so it can be unit tested.
//
// How sync works:
// - Every local change records the item's id as "dirty" (added, edited or removed).
// - Push: dirty items that still exist are upserted; dirty ids that no longer exist
//   are marked deleted on the server. Afterwards an id stays dirty only if it was
//   changed again while the upload was in flight.
// - Pull: rows the server changed since the last sync are applied locally, except
//   for ids that are still dirty (the local edit is newer and will be pushed next).
import { validateItem, type Item, type Location } from './pantry.ts';

export const SYNC_KEY = 'digipan.sync.v1';
/** Re-read a little before the cursor so a slow concurrent write is never missed. */
export const PULL_OVERLAP_MS = 30_000;

export type SyncState = {
  /** The account this device's pantry belongs to, or null if it has never synced. */
  userId: string | null;
  /** Server time of the newest change already applied here. */
  cursor: string | null;
  /** Ids changed on this device and not yet uploaded. */
  dirty: string[];
  lastSyncedAt: number | null;
};

export const EMPTY_SYNC_STATE: SyncState = { userId: null, cursor: null, dirty: [], lastSyncedAt: null };

export type RemoteRow = {
  id: string;
  name: string;
  quantity: number | string;
  unit: string;
  location: string;
  purchased_on: string;
  estimated_on: string;
  deleted_at: string | null;
  updated_at: string;
};

export type UpsertRow = Omit<RemoteRow, 'updated_at' | 'quantity'> & { user_id: string; quantity: number };

export function readSyncState(storage: Pick<Storage, 'getItem'>): SyncState {
  const raw = storage.getItem(SYNC_KEY);
  if (raw === null) return EMPTY_SYNC_STATE;
  try {
    const data = JSON.parse(raw);
    return {
      userId: typeof data.userId === 'string' ? data.userId : null,
      cursor: typeof data.cursor === 'string' ? data.cursor : null,
      dirty: Array.isArray(data.dirty) ? data.dirty.filter((id: unknown) => typeof id === 'string') : [],
      lastSyncedAt: typeof data.lastSyncedAt === 'number' ? data.lastSyncedAt : null,
    };
  } catch {
    // Unreadable sync bookkeeping is recoverable: a full re-sync rebuilds it.
    return EMPTY_SYNC_STATE;
  }
}

export function writeSyncState(storage: Pick<Storage, 'setItem'>, state: SyncState) {
  storage.setItem(SYNC_KEY, JSON.stringify(state));
}

/** A stable string form of an item, for "did this change?" comparisons. */
export function itemKey(item: Item) {
  return JSON.stringify([item.id, item.name, item.quantity, item.unit, item.location, item.purchased, item.target]);
}

/** Ids added, removed, or edited between two versions of the pantry. */
export function changedIds(before: Item[], after: Item[]): string[] {
  const old = new Map(before.map((i) => [i.id, itemKey(i)]));
  const changed = new Set<string>();
  for (const item of after) {
    if (old.get(item.id) !== itemKey(item)) changed.add(item.id);
    old.delete(item.id);
  }
  for (const id of old.keys()) changed.add(id);
  return [...changed];
}

export function addDirty(dirty: string[], ids: string[]) {
  return [...new Set([...dirty, ...ids])];
}

export type PushPlan = {
  upserts: UpsertRow[];
  deletes: string[];
  /** What was sent for each id: the item's key, or null for a deletion. */
  sent: Record<string, string | null>;
};

export function planPush(items: Item[], dirty: string[], userId: string): PushPlan {
  const byId = new Map(items.map((i) => [i.id, i]));
  const plan: PushPlan = { upserts: [], deletes: [], sent: {} };
  for (const id of dirty) {
    const item = byId.get(id);
    if (item) {
      plan.upserts.push(toRow(item, userId));
      plan.sent[id] = itemKey(item);
    } else {
      plan.deletes.push(id);
      plan.sent[id] = null;
    }
  }
  return plan;
}

/** After a successful push, keep only ids that changed again during the upload. */
export function settleDirty(items: Item[], dirty: string[], sent: PushPlan['sent']): string[] {
  const byId = new Map(items.map((i) => [i.id, i]));
  return dirty.filter((id) => {
    if (!(id in sent)) return true;
    const item = byId.get(id);
    return (item ? itemKey(item) : null) !== sent[id];
  });
}

export function toRow(item: Item, userId: string): UpsertRow {
  return {
    user_id: userId,
    id: item.id,
    name: item.name,
    quantity: item.quantity,
    unit: item.unit,
    location: item.location,
    purchased_on: item.purchased,
    estimated_on: item.target,
    deleted_at: null,
  };
}

/** Converts a server row to an item, or null if it isn't valid. */
export function fromRow(row: RemoteRow): Item | null {
  const item: Item = {
    id: row.id,
    name: row.name,
    quantity: Number(row.quantity),
    unit: row.unit,
    location: row.location as Location,
    purchased: row.purchased_on,
    target: row.estimated_on,
  };
  try {
    validateItem(item);
    return item;
  } catch {
    return null;
  }
}

/** Applies server changes to the local pantry, keeping local edits that haven't been pushed. */
export function applyPull(items: Item[], dirty: string[], rows: RemoteRow[]): Item[] {
  const pending = new Set(dirty);
  const next = new Map(items.map((i) => [i.id, i]));
  for (const row of rows) {
    if (pending.has(row.id)) continue;
    if (row.deleted_at) {
      next.delete(row.id);
      continue;
    }
    const item = fromRow(row);
    if (item) next.set(item.id, item);
  }
  return [...next.values()];
}

export function nextCursor(rows: RemoteRow[], current: string | null): string | null {
  let newest = current;
  for (const row of rows) {
    if (!newest || Date.parse(row.updated_at) > Date.parse(newest)) newest = row.updated_at;
  }
  return newest;
}

/** Where the next pull starts: slightly before the cursor, or from the beginning. */
export function pullFrom(cursor: string | null): string | null {
  if (!cursor) return null;
  return new Date(Date.parse(cursor) - PULL_OVERLAP_MS).toISOString();
}
