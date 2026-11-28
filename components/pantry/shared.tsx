import { Package, Refrigerator, Snowflake } from 'lucide-react';
import { remaining, type Item, type Location } from '@/lib/pantry';
import { freshnessPill, toneOf } from '@/lib/pantry-display';

export const LOCATIONS: Location[] = ['Fridge', 'Freezer', 'Pantry'];
export const LOCATION_ICONS = { Fridge: Refrigerator, Freezer: Snowflake, Pantry: Package };

export type ItemActions = {
  onEdit: (item: Item) => void;
  onUseOne: (item: Item) => void;
  onFinish: (item: Item) => void;
  onDiscard: (item: Item) => void;
};

/** Days until the estimate, with its tone and pill text. */
export function itemStatus(target: string, date: string) {
  const days = remaining(target, date);
  return { days, tone: toneOf(days), pill: freshnessPill(days) };
}

export function FreshnessPill({ target, date }: { target: string; date: string }) {
  const { pill, tone } = itemStatus(target, date);
  return <span className={`pill ${tone}`}>{pill}</span>;
}
