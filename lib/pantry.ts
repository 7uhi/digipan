export type Location = 'Fridge' | 'Freezer' | 'Pantry';
export type Item = { id: string; name: string; quantity: number; unit: string; location: Location; purchased: string; target: string };
export const STORAGE_KEY = 'digipan.pantry.v1';
export const SOURCE = 'https://www.foodsafety.gov/food-safety-charts/cold-food-storage-charts';
export const FOODS: {name:string;days:number;condition:string;unit:string;source?:string;sourceName?:string}[] = [
  { name: 'Green onions', days: 7, condition: 'In a plastic bag; refrigerated', unit: 'bunches', source: 'https://yardandgarden.extension.iastate.edu/how-to/all-about-onions', sourceName: 'Iowa State Extension' },
  { name: 'Eggs', days: 21, condition: 'Raw, in their shells; refrigerated', unit: 'eggs' },
  { name: 'Chicken', days: 1, condition: 'Raw chicken; refrigerated', unit: 'packs' },
  { name: 'Ground beef', days: 1, condition: 'Raw ground beef; refrigerated', unit: 'packs' },
  { name: 'Steak', days: 3, condition: 'Raw steak; refrigerated', unit: 'pieces' },
  { name: 'Bacon', days: 7, condition: 'Refrigerated bacon', unit: 'packs' },
  { name: 'Raw sausage', days: 1, condition: 'Raw sausage; refrigerated', unit: 'packs' },
  { name: 'Shrimp', days: 3, condition: 'Fresh shrimp; refrigerated', unit: 'packs' },
  { name: 'Hot dogs (unopened)', days: 14, condition: 'Unopened package; refrigerated', unit: 'packs' },
];
export function today(now = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
}
function dayNumber(value: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return NaN;
  const date = new Date(value+'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0,10) === value ? date.getTime()/86400000 : NaN;
}
export function validDate(value: string) { return Number.isFinite(dayNumber(value)); }
export function addDays(value: string, days: number): string {
  const time = dayNumber(value) + days;
  if (!Number.isInteger(days) || !Number.isFinite(time) || days < 0 || days > 36500) return '';
  const result = new Date(time*86400000).toISOString().slice(0,10);
  return validDate(result) ? result : '';
}
export function remaining(target: string, date = today()) { return dayNumber(target)-dayNumber(date); }
export function freshness(days: number) {
  if (days < 0) return { label: 'Past estimated date', detail: `${Math.abs(days)} ${days === -1 ? 'day' : 'days'} past`, tone: 'past' };
  if (days === 0) return { label: 'Estimated date today', detail: 'Today', tone: 'urgent' };
  if (days <= 3) return { label: 'Use within 3 days', detail: `${days} ${days === 1 ? 'day' : 'days'} left`, tone: 'urgent' };
  if (days <= 7) return { label: 'Use within a week', detail: `${days} days left`, tone: 'soon' };
  return { label: 'Estimated freshness', detail: `${days} days left`, tone: 'later' };
}
export function validateItem(value: unknown): asserts value is Item {
  const item = value as Item;
  if (!item || typeof item.id !== 'string' || !item.id || typeof item.name !== 'string' || !item.name.trim() || item.name.length > 100 || !Number.isFinite(item.quantity) || item.quantity <= 0 || typeof item.unit !== 'string' || !item.unit.trim() || item.unit.length > 30 || !['Fridge','Freezer','Pantry'].includes(item.location) || !validDate(item.purchased) || !validDate(item.target) || item.target < item.purchased) throw new Error('Check the item name, positive quantity, and dates. The target date must be on or after purchase.');
}
function validateItems(items: Item[]) {
  const ids = new Set<string>();
  for (const item of items) {
    validateItem(item);
    if (ids.has(item.id)) throw new Error('Duplicate pantry IDs');
    ids.add(item.id);
  }
}
export function decode(raw: string | null): Item[] {
  if (raw === null) return [];
  const data = JSON.parse(raw);
  if (data.version !== 1 || !Array.isArray(data.items)) throw new Error('Unsupported pantry data');
  validateItems(data.items);
  return data.items;
}
export function encode(items: Item[]) { validateItems(items); return JSON.stringify({version:1,items}); }

/** Step by whole units without rounding away small remainders or exposing 1.1 - 1 noise. */
export function stepQuantity(quantity: number, step: number) {
  const value = String(quantity);
  const next = quantity + step;
  // Very small inputs such as 1e-7 already use scientific notation.
  if (value.includes('e')) return next;
  return Number(next.toFixed(value.split('.')[1]?.length ?? 0));
}
export function consumeOne(items: Item[], id: string) {
  return items.flatMap(i=>i.id !== id ? [i] : i.quantity <= 1 ? [] : [{...i,quantity: stepQuantity(i.quantity,-1)}]);
}

export function saveSnapshot(storage: Pick<Storage, 'getItem' | 'setItem'>, expected: string | null, items: Item[]) {
  if (storage.getItem(STORAGE_KEY) !== expected) throw new Error('Your pantry changed in another window. Reload this page before making more changes.');
  const raw = encode(items);
  storage.setItem(STORAGE_KEY, raw);
  return raw;
}

// Preferences have their own key so older pantry snapshots and custom units remain intact.
export const UNIT_PREFERENCES_KEY = 'digipan.units.v1';
export type UnitPreferences = Record<string, string>;
export function foodKey(name: string) { return name.trim().toLowerCase().replace(/\s+/g, ' '); }
export function readUnitPreferences(storage: Pick<Storage, 'getItem'>): UnitPreferences {
  const raw = storage.getItem(UNIT_PREFERENCES_KEY);
  if (raw === null) return Object.create(null) as UnitPreferences;
  const data = JSON.parse(raw);
  if (!data || data.version !== 1 || !data.units || typeof data.units !== 'object' || Array.isArray(data.units)) throw new Error('Could not read unit preferences.');
  const units: UnitPreferences = Object.create(null);
  for (const [name, unit] of Object.entries(data.units)) {
    if (!name || typeof unit !== 'string' || !unit.trim() || unit.length > 30) throw new Error('Invalid unit preference.');
    units[name] = unit;
  }
  return units;
}
export function suggestedUnit(name: string, preferences: UnitPreferences, items: Item[]): string {
  const key = foodKey(name);
  if (Object.hasOwn(preferences, key)) return preferences[key];
  // Existing purchases provide a useful initial default without rewriting stored data.
  for (let index = items.length - 1; index >= 0; index--) {
    if (foodKey(items[index].name) === key) return items[index].unit;
  }
  return FOODS.find(food => foodKey(food.name) === key)?.unit ?? 'items';
}
export function rememberUnit(storage: Pick<Storage, 'getItem' | 'setItem'>, name: string, unit: string) {
  const key = foodKey(name);
  const cleanUnit = unit.trim();
  if (!key || !cleanUnit || cleanUnit.length > 30) throw new Error('Invalid unit preference.');
  // Read the latest preferences at write time to retain choices saved in other tabs.
  const units = readUnitPreferences(storage);
  units[key] = cleanUnit;
  storage.setItem(UNIT_PREFERENCES_KEY, JSON.stringify({ version: 1, units }));
  return units;
}

export type PantryView = 'list' | 'cards';
export type FreshnessFilter = 'all' | 'soon' | 'past' | 'later';
export const VIEW_KEY = 'digipan.view.v1';
export function readPantryView(storage: Pick<Storage, 'getItem'>): PantryView {
  try { return storage.getItem(VIEW_KEY) === 'cards' ? 'cards' : 'list'; }
  catch { return 'list'; }
}
export function filterPantry(items: Item[], location: Location | 'all', freshness: FreshnessFilter, date: string): Item[] {
  return items.filter(item => {
    if (location !== 'all' && item.location !== location) return false;
    const days = remaining(item.target, date);
    return freshness === 'all' || (freshness === 'soon' && days >= 0 && days <= 7) || (freshness === 'past' && days < 0) || (freshness === 'later' && days > 7);
  }).sort((a,b) => a.target.localeCompare(b.target) || a.name.localeCompare(b.name));
}

// Singular forms for the built-in units. Custom units are shown exactly as typed.
const SINGULAR_UNITS: Record<string, string> = {
  items: 'item', packs: 'pack', bunches: 'bunch', bags: 'bag', boxes: 'box', bottles: 'bottle',
  cans: 'can', jars: 'jar', pieces: 'piece', eggs: 'egg', grams: 'gram', kilograms: 'kilogram',
  ounces: 'ounce', pounds: 'pound', milliliters: 'milliliter', liters: 'liter', cartons: 'carton',
};
export function formatQuantity(quantity: number, unit: string) {
  const singular = quantity === 1 ? SINGULAR_UNITS[unit.toLowerCase()] : undefined;
  return `${quantity} ${singular ?? unit}`;
}
export function formatDate(value: string) {
  return new Date(value + 'T12:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}
/** Milliseconds until the next local midnight, so "today" can refresh exactly when the day changes. */
export function msUntilNextDay(now = new Date()) {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return next.getTime() - now.getTime();
}
