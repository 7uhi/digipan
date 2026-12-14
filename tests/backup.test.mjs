import test from 'node:test';
import assert from 'node:assert/strict';
import { EMPTY_SYNC_STATE, SYNC_KEY } from '../lib/sync-core.ts';
import { getPantrySnapshot, getViewSnapshot, onLocalPantryChange, restoreLocalBackup, subscribeToStorage } from '../lib/pantry-store.ts';
import { createBackup, parseBackup, restoreBackup } from '../lib/backup.ts';
import { STORAGE_KEY, UNIT_PREFERENCES_KEY, VIEW_KEY, encode, readUnitPreferences } from '../lib/pantry.ts';

const oats = {
  id: 'a', name: 'Oats', quantity: 1.25, unit: 'tins', location: 'Pantry',
  purchased: '2026-03-01', target: '2026-07-01',
};
const initial = encode([oats]);
const backup = { items: [oats, { ...oats, id: 'b' }], units: { oats: 'tins' }, view: 'cards' };

function storage(entries = {}) {
  const data = new Map(Object.entries(entries));
  return {
    data,
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: key => data.delete(key),
  };
}

test('backups preserve separate purchases, custom units, view and unrelated browser data', () => {
  const source = storage();
  const raw = restoreBackup(source, null, backup);
  assert.equal(raw, encode(backup.items));
  const exported = createBackup(source);
  assert.deepEqual(parseBackup(exported), backup);
  const destination = storage({ unrelated: 'keep' });
  restoreBackup(destination, null, parseBackup(exported));
  assert.equal(createBackup(destination), exported);
  assert.equal(destination.getItem('unrelated'), 'keep');
});

test('empty inventory and legacy v1 files are supported, omitted preferences stay intact', () => {
  const local = storage();
  assert.deepEqual(parseBackup(createBackup(local)), { items: [], units: {}, view: 'list' });
  const raw = restoreBackup(local, null, backup);
  restoreBackup(local, raw, parseBackup(encode([])));
  assert.equal(local.getItem(STORAGE_KEY), encode([]));
  assert.equal(readUnitPreferences(local).oats, 'tins');
  assert.equal(local.getItem(VIEW_KEY), 'cards');
});

test('failed unit preference reads still allow inventory export, unreadable inventory never becomes empty', () => {
  const local = storage({ [STORAGE_KEY]: initial, [UNIT_PREFERENCES_KEY]: '{' });
  assert.deepEqual(parseBackup(createBackup(local)), { items: [oats], view: 'list' });
  local.setItem(STORAGE_KEY, '{');
  assert.throws(() => createBackup(local));
});

test('invalid JSON, unsupported formats, bad purchases and invalid preferences fail before writes', () => {
  for (const text of ['{', 'null', '[]', '{}', '{"version":2,"items":[]}', '{"version":1,"items":[],"extra":true}']) {
    assert.throws(() => parseBackup(text));
  }
  const local = storage();
  let writes = 0;
  local.setItem = () => writes++;
  for (const change of [
    { items: [{ ...oats, id: 'a'.repeat(65) }] }, { items: [{ ...oats, id: '__proto__' }] },
    { items: [{ ...oats, id: 'a\0b' }] },
    { items: null }, { items: [oats, oats] }, { items: [{ ...oats, quantity: 0 }] },
    { items: [{ ...oats, purchased: '9999-01-01', target: '9999-01-02' }] },
    { items: [{ ...oats, purchased: '0000-01-01' }] }, { items: [{ ...oats, target: '2026-02-29' }] },
    { units: null }, { units: [] }, { units: { oats: '' } }, { view: 'grid' },
  ]) {
    const invalid = { ...backup, ...change };
    assert.throws(() => parseBackup(JSON.stringify({ version: 1, ...invalid })));
    assert.throws(() => restoreBackup(local, null, invalid));
    assert.equal(writes, 0);
  }
});

test('stale preview never overwrites new purchases, including changes during preference writes', () => {
  const local = storage({ [STORAGE_KEY]: initial });
  assert.throws(() => restoreBackup(local, null, backup), /changed/);
  assert.equal(local.data.size, 1);
  const write = local.setItem;
  local.setItem = (key, value) => {
    write(key, value);
    if (key === VIEW_KEY) write(STORAGE_KEY, encode([]));
  };
  assert.throws(() => restoreBackup(local, initial, backup), /changed/);
  assert.deepEqual(local.data, new Map([[STORAGE_KEY, encode([])]]));
});

test('storage failures at every write preserve previous inventory and roll preferences back', () => {
  for (const failKey of [UNIT_PREFERENCES_KEY, VIEW_KEY, STORAGE_KEY]) {
    const local = storage({ [STORAGE_KEY]: initial, [UNIT_PREFERENCES_KEY]: '{"version":1,"units":{}}' });
    const before = new Map(local.data);
    const write = local.setItem;
    local.setItem = (key, value) => {
      if (key === failKey) throw new Error('quota exceeded');
      write(key, value);
    };
    assert.throws(() => restoreBackup(local, initial, backup), /quota/);
    assert.deepEqual(local.data, before);
  }
});

test('rollback reverses writes so a full store can recover a larger units preference', () => {
  const local = storage({
    [STORAGE_KEY]: encode([]),
    [UNIT_PREFERENCES_KEY]: '{"version":1,"units":{"salad":"bunches"}}',
    [VIEW_KEY]: 'list',
  });
  const before = new Map(local.data);
  const usage = () => [...local.data.values()].join('').length;
  const limit = usage();
  local.setItem = (key, value) => {
    if (usage() - local.getItem(key).length + value.length > limit) throw new Error('quota exceeded');
    local.data.set(key, value);
  };
  assert.throws(() => restoreBackup(local, encode([]), { ...backup, units: {} }), /quota/);
  assert.deepEqual(local.data, before);
});

test('linked or unreadable account metadata blocks restore, with no account data in downloads', () => {
  const linked = JSON.stringify({ ...EMPTY_SYNC_STATE, userId: 'user', dirty: ['b'] });
  for (const sync of [linked, '{', '{}', JSON.stringify({ ...EMPTY_SYNC_STATE, dirty: ['b'] })]) {
    const local = storage({ [SYNC_KEY]: sync, [STORAGE_KEY]: initial, 'digipan.auth': 'private' });
    const before = new Map(local.data);
    assert.deepEqual(JSON.parse(createBackup(local)), { version: 1, items: [oats], units: {}, view: 'list' });
    assert.throws(() => restoreBackup(local, initial, backup), /sync/);
    assert.deepEqual(local.data, before);
  }
});

test('a local restore refreshes the UI store without scheduling an account upload', t => {
  const local = storage({ [SYNC_KEY]: JSON.stringify(EMPTY_SYNC_STATE) });
  for (const [key, value] of [['window', new EventTarget()], ['localStorage', local]]) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => {
      if (previous) Object.defineProperty(globalThis, key, previous);
      else delete globalThis[key];
    });
  }
  let emitted = 0;
  let uploads = 0;
  const unsubscribe = subscribeToStorage(() => emitted++);
  const stop = onLocalPantryChange(() => uploads++);
  try {
    assert.deepEqual(getPantrySnapshot().items, []);
    const raw = restoreLocalBackup(null, backup);
    assert.deepEqual(getPantrySnapshot(), { status: 'ready', items: backup.items, raw });
    assert.equal(getViewSnapshot(), 'cards');
    assert.equal(emitted, 1);
    assert.equal(uploads, 0);
  } finally {
    unsubscribe();
    stop();
  }
});
