'use client';

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { consumeOne, today, validateItem, type Item, type PantryView } from '@/lib/pantry';
import {
  getPantrySnapshot,
  getServerPantrySnapshot,
  getServerViewSnapshot,
  getViewSnapshot,
  rememberItemUnit,
  saveView,
  subscribeToStorage,
  updatePantry,
} from '@/lib/pantry-store';
import { registerPantryTools } from '@/lib/webmcp';
import { itemKey } from '@/lib/sync-core';

const NO_ITEMS: Item[] = [];
const UNREADABLE_MESSAGE =
  'Your saved pantry could not be read. It has not been changed. Try reopening this page or restoring browser storage access.';

function messageOf(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

function requireCurrent(items: Item[], original: Item) {
  const current = items.find(item => item.id === original.id);
  if (!current || itemKey(current) !== itemKey(original)) {
    throw new Error('This purchase changed or was removed. Reopen it to see the latest details.');
  }
}

export function usePantry() {
  const snapshot = useSyncExternalStore(subscribeToStorage, getPantrySnapshot, getServerPantrySnapshot);
  const [saveError, setSaveError] = useState('');

  const loaded = snapshot.status !== 'loading';
  const blocked = snapshot.status === 'unreadable';
  const items = snapshot.status === 'ready' ? snapshot.items : NO_ITEMS;
  const error = blocked ? UNREADABLE_MESSAGE : saveError;

  /** Runs a change and reports failures in the pantry banner. Returns whether it saved. */
  const apply = useCallback((change: (items: Item[]) => Item[]) => {
    try {
      updatePantry(change);
      setSaveError('');
      return true;
    } catch (e) {
      setSaveError(messageOf(e, 'Could not save your changes.'));
      return false;
    }
  }, []);

  /**
   * Adds a new item, or replaces the item with `replacingId`. Throws a
   * user-facing Error if the item is invalid or could not be saved.
   * Returns whether the unit preference was also remembered.
   */
  const save = useCallback((item: Item, replacingId: string | null, original: Item | null) => {
    validateItem(item);
    if (item.purchased > today()) throw new Error('Choose today or an earlier purchase date.');
    updatePantry((current) => {
      if (replacingId === null) return [...current, item];
      if (original?.id !== replacingId || item.id !== replacingId) throw new Error('Reopen this purchase to edit it.');
      requireCurrent(current, original);
      return current.map((i) => (i.id === replacingId ? item : i));
    });
    setSaveError('');
    return rememberItemUnit(item);
  }, []);

  const remove = useCallback((item: Item) => apply((current) => {
    requireCurrent(current, item);
    return current.filter((i) => i.id !== item.id);
  }), [apply]);

  /** Puts a removed item back. */
  const restore = useCallback(
    (item: Item) => apply((current) => {
      if (current.some(i => i.id === item.id)) throw new Error('This purchase is already in your pantry.');
      return [...current, item];
    }),
    [apply],
  );

  /** Uses one unit; returns 'finished' if that was the last one. */
  const consume = useCallback(
    (item: Item): 'updated' | 'finished' | 'failed' => {
      const finished = item.quantity <= 1;
      if (!apply((current) => {
        requireCurrent(current, item);
        return consumeOne(current, item.id);
      })) return 'failed';
      return finished ? 'finished' : 'updated';
    },
    [apply],
  );

  // Optional browser agent tools. They act on the store directly, so they
  // always see the latest saved pantry without going through React state.
  useEffect(
    () =>
      registerPantryTools({
        list: () => {
          const current = getPantrySnapshot();
          if (current.status !== 'ready') throw new Error('Pantry storage is unavailable.');
          return current.items;
        },
        add: (item) => {
          try {
            updatePantry((current) => [...current, item]);
          } catch {
            return false;
          }
          rememberItemUnit(item);
          return true;
        },
      }),
    [],
  );

  return { loaded, blocked, items, error, save, remove, restore, consume, clearError: () => setSaveError('') };
}

export function usePantryView() {
  const stored = useSyncExternalStore(subscribeToStorage, getViewSnapshot, getServerViewSnapshot);
  // If storage refuses the write, still switch the view for this visit.
  const [fallback, setFallback] = useState<PantryView | null>(null);
  const setView = useCallback((view: PantryView) => {
    const saved = saveView(view);
    setFallback(saved ? null : view);
    return saved;
  }, []);
  return [fallback ?? stored, setView] as const;
}
