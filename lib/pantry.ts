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
export function decode(raw: string | null): Item[] {
  if (raw === null) return [];
  const data = JSON.parse(raw);
  if (data.version !== 1 || !Array.isArray(data.items)) throw new Error('Unsupported pantry data');
  data.items.forEach(validateItem);
  if (new Set(data.items.map((i: Item)=>i.id)).size !== data.items.length) throw new Error('Duplicate pantry IDs');
  return data.items;
}
export function encode(items: Item[]) { items.forEach(validateItem); return JSON.stringify({version:1,items}); }
export function useOne(items: Item[], id: string) {
  return items.flatMap(i=>i.id !== id ? [i] : i.quantity <= 1 ? [] : [{...i,quantity: Math.round((i.quantity-1)*1000000)/1000000}]);
}

export function saveSnapshot(storage: Pick<Storage, 'getItem' | 'setItem'>, expected: string | null, items: Item[]) {
  if (storage.getItem(STORAGE_KEY) !== expected) throw new Error('Your pantry changed in another window. Reload this page before making more changes.');
  const raw = encode(items);
  storage.setItem(STORAGE_KEY, raw);
  return raw;
}
