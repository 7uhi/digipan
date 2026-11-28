import { Clock3, Package, Refrigerator, Snowflake } from 'lucide-react';
import { freshness, remaining, type Location } from '@/lib/pantry';

export const LOCATIONS: Location[] = ['Fridge', 'Freezer', 'Pantry'];
export const LOCATION_ICONS = { Fridge: Refrigerator, Freezer: Snowflake, Pantry: Package };

export function itemStatus(target: string, date: string) {
  return freshness(remaining(target, date));
}

export function FreshnessNote({ target, date, iconSize = 15 }: { target: string; date: string; iconSize?: number }) {
  const status = itemStatus(target, date);
  return (
    <div className={`freshness ${status.tone}`}>
      <Clock3 size={iconSize} />
      <span>{status.label}</span>
      <strong>{status.detail}</strong>
    </div>
  );
}
