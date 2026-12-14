import {
  STORAGE_KEY, UNIT_PREFERENCES_KEY, VIEW_KEY, decode, encode, readPantryView, readUnitPreferences, today,
  type Item, type PantryView, type UnitPreferences,
} from './pantry.ts';
import { SYNC_KEY } from './sync-core.ts';

export type PantryBackup = { items: Item[]; units?: UnitPreferences; view?: PantryView };
type StorageAccess = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export function createBackup(storage: Pick<Storage, 'getItem'>): string {
  const items = decode(storage.getItem(STORAGE_KEY));
  let units: UnitPreferences | undefined;
  try {
    units = readUnitPreferences(storage);
  } catch {
    // A damaged preference must not prevent recovery of the purchases.
  }
  return JSON.stringify({ version: 1, items, units, view: readPantryView(storage) });
}

// Use the pantry's regular validators both for preview and immediately before writing.
function prepare({ items, units, view }: PantryBackup) {
  if (!Array.isArray(items)) throw new Error('Missing pantry items.');
  const inventory = encode(items);
  const date = today();
  for (const { id, purchased, name, unit } of items) {
    // Local purchases are eligible for upload on a later sign-in. Keep IDs
    // compatible with the sync map and the database's 64-character limit.
    if (!id.trim() || id.length > 128 || [...id].length > 64 || Object.hasOwn(Object.prototype, id) || purchased.startsWith('0000-')) {
      throw new Error('Invalid purchase ID or date.');
    }
    if ([id, name, unit].some(value => value.includes('\0'))) throw new Error('Invalid purchase text.');
    if (purchased > date) throw new Error('The backup contains a future purchase. Check your device date.');
  }
  const preferences = new Map<string, string>();
  if (units !== undefined) {
    const raw = JSON.stringify({ version: 1, units });
    readUnitPreferences({ getItem: () => raw });
    preferences.set(UNIT_PREFERENCES_KEY, raw);
  }
  if (view !== undefined) {
    if (view !== 'list' && view !== 'cards') throw new Error('Invalid pantry view.');
    preferences.set(VIEW_KEY, view);
  }
  return { inventory, preferences };
}

export function parseBackup(text: string): PantryBackup {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('Choose a valid DigiPan JSON file.');
  }
  if (data?.version !== 1 || Object.keys(data).some(key => !['version', 'items', 'units', 'view'].includes(key))) {
    throw new Error('This file is not a supported DigiPan backup.');
  }
  delete data.version;
  prepare(data);
  return data;
}

export function restoreBackup(storage: StorageAccess, expectedRaw: string | null, backup: PantryBackup): string {
  const { inventory, preferences } = prepare(backup);
  const checkInventory = () => {
    // readSyncState normally recovers corrupt data as signed-out. For a
    // replacement, require explicit confirmation that this pantry is unlinked.
    const raw = storage.getItem(SYNC_KEY);
    if (raw !== null) {
      let state;
      try {
        state = JSON.parse(raw);
      } catch {
        throw new Error('Could not verify that sync is signed out.');
      }
      if (state?.userId !== null || !Array.isArray(state.dirty) || state.dirty.length) {
        throw new Error('Restore is only available for a local pantry. Sign out of sync first.');
      }
    }
    if (storage.getItem(STORAGE_KEY) !== expectedRaw) {
      throw new Error('Your pantry changed. Review the backup again before restoring.');
    }
  };
  checkInventory();
  // localStorage has no multi-key transaction. Commit inventory last, undo only our own writes.
  const written = new Map<string, string | null>();
  try {
    for (const [key, value] of preferences) {
      const previous = storage.getItem(key);
      if (previous === value) continue;
      storage.setItem(key, value);
      written.set(key, previous);
    }
    checkInventory();
    storage.setItem(STORAGE_KEY, inventory);
    return inventory;
  } catch (error) {
    let incomplete = false;
    for (const [key, previous] of [...written].reverse()) {
      try {
        if (storage.getItem(key) !== preferences.get(key)) continue;
        if (previous === null) storage.removeItem(key);
        else storage.setItem(key, previous);
      } catch {
        incomplete = true;
      }
    }
    if (incomplete) throw new Error('Restore failed. Your purchases were not replaced, but preferences may have changed.');
    throw error;
  }
}
