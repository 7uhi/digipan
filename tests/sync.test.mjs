import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EMPTY_SYNC_STATE, SYNC_KEY, addDirty, applyPull, changedIds, fromRow, nextCursor, planPush, pullFrom,
  readSyncState, settleDirty, toRow, writeSyncState,
} from '../lib/sync-core.ts';

const USER = '11111111-1111-4111-8111-111111111111';
const eggs = { id: 'a', name: 'Eggs', quantity: 12, unit: 'eggs', location: 'Fridge', purchased: '2026-11-20', target: '2026-12-11' };
const rice = { id: 'b', name: 'Rice', quantity: 1, unit: 'bags', location: 'Pantry', purchased: '2026-11-01', target: '2027-11-01' };
const row = (item, extra = {}) => {
  const rest = { ...toRow(item, USER) };
  delete rest.user_id;
  return { ...rest, updated_at: '2026-11-28T10:00:00.000Z', ...extra };
};

test('changedIds finds added, edited, and removed items', () => {
  assert.deepEqual(changedIds([], [eggs]), ['a']);
  assert.deepEqual(changedIds([eggs, rice], [eggs, rice]), []);
  assert.deepEqual(changedIds([eggs, rice], [{ ...eggs, quantity: 11 }, rice]), ['a']);
  assert.deepEqual(changedIds([eggs, rice], [rice]), ['a']);
  assert.deepEqual(changedIds([eggs], [rice]).sort(), ['a', 'b']);
});

test('push uploads existing dirty items and deletes missing ones', () => {
  const plan = planPush([eggs, rice], ['a', 'gone'], USER);
  assert.equal(plan.upserts.length, 1);
  assert.deepEqual(plan.upserts[0], { user_id: USER, id: 'a', name: 'Eggs', quantity: 12, unit: 'eggs', location: 'Fridge', purchased_on: '2026-11-20', estimated_on: '2026-12-11', deleted_at: null });
  assert.deepEqual(plan.deletes, ['gone']);
});

test('an undo after removal is pushed as an upsert that clears the deletion', () => {
  const plan = planPush([eggs], ['a'], USER);
  assert.equal(plan.upserts[0].deleted_at, null);
  assert.deepEqual(plan.deletes, []);
});

test('edits made while a push is in flight stay dirty', () => {
  const plan = planPush([eggs, rice], ['a', 'b'], USER);
  // During the upload: eggs used once, a new item added, rice unchanged.
  const now = [{ ...eggs, quantity: 11 }, rice, { ...rice, id: 'c' }];
  const dirty = addDirty(['a', 'b'], ['c']);
  assert.deepEqual(settleDirty(now, dirty, plan.sent).sort(), ['a', 'c']);
});

test('a deletion stays dirty if the item came back during the push', () => {
  const plan = planPush([], ['a'], USER);
  assert.deepEqual(settleDirty([eggs], ['a'], plan.sent), ['a']);
  assert.deepEqual(settleDirty([], ['a'], plan.sent), []);
});

test('pull adds, updates, and removes items but keeps unpushed local edits', () => {
  const local = [eggs, rice];
  const rows = [
    row({ ...eggs, quantity: 6 }), // edited elsewhere
    row(rice, { deleted_at: '2026-11-28T10:00:00Z' }), // removed elsewhere
    row({ ...rice, id: 'c', name: 'Pasta' }), // added elsewhere
  ];
  const next = applyPull(local, [], rows);
  assert.deepEqual(next.map((i) => [i.id, i.name, i.quantity]).sort(), [['a', 'Eggs', 6], ['c', 'Pasta', 1]]);
  // Eggs was edited here and not pushed yet: the local version wins for now.
  const kept = applyPull([{ ...eggs, quantity: 9 }], ['a'], rows);
  assert.equal(kept.find((i) => i.id === 'a').quantity, 9);
});

test('pull ignores invalid rows and is safe to apply twice', () => {
  const bad = row({ ...eggs, id: 'x' }, { location: 'Garage' });
  const rows = [row(eggs), bad];
  const once = applyPull([], [], rows);
  assert.deepEqual(once, [eggs]);
  assert.deepEqual(applyPull(once, [], rows), once);
  assert.equal(fromRow({ ...row(eggs), quantity: '2.500000' }).quantity, 2.5);
});

test('cursor advances to the newest change and pulls overlap slightly', () => {
  const rows = [row(eggs, { updated_at: '2026-11-28T10:00:05.123456+00:00' }), row(rice, { updated_at: '2026-11-28T09:00:00Z' })];
  assert.equal(nextCursor(rows, null), '2026-11-28T10:00:05.123456+00:00');
  assert.equal(nextCursor([], '2026-11-01T00:00:00Z'), '2026-11-01T00:00:00Z');
  assert.equal(pullFrom(null), null);
  assert.equal(pullFrom('2026-11-28T10:00:30.000Z'), '2026-11-28T10:00:00.000Z');
});

test('sync state round-trips and recovers from bad data', () => {
  let raw = null;
  const storage = { getItem: () => raw, setItem: (key, value) => { assert.equal(key, SYNC_KEY); raw = value; } };
  assert.deepEqual(readSyncState(storage), EMPTY_SYNC_STATE);
  const state = { userId: USER, cursor: '2026-11-28T10:00:00Z', dirty: ['a'], lastSyncedAt: 5 };
  writeSyncState(storage, state);
  assert.deepEqual(readSyncState(storage), state);
  raw = '{broken';
  assert.deepEqual(readSyncState(storage), EMPTY_SYNC_STATE);
});
