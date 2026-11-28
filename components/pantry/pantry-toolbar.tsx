import { LayoutGrid, List } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import type { FreshnessFilter, Location, PantryView } from '@/lib/pantry';
import { LOCATIONS } from './shared';

type Props = {
  location: Location | 'all';
  freshness: FreshnessFilter;
  view: PantryView;
  onLocationChange: (value: Location | 'all') => void;
  onFreshnessChange: (value: FreshnessFilter) => void;
  onViewChange: (value: PantryView) => void;
};

export function PantryToolbar({ location, freshness, view, onLocationChange, onFreshnessChange, onViewChange }: Props) {
  return (
    <div className="pantry-toolbar">
      <div className="pantry-filters">
        <div className="field">
          <label id="storage-filter-label">Storage</label>
          <Select value={location} onValueChange={(value) => onLocationChange(value as Location | 'all')}>
            <SelectTrigger aria-labelledby="storage-filter-label">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All locations</SelectItem>
              {LOCATIONS.map((l) => (
                <SelectItem key={l} value={l}>
                  {l}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="field">
          <label id="freshness-filter-label">Freshness</label>
          <Select value={freshness} onValueChange={(value) => onFreshnessChange(value as FreshnessFilter)}>
            <SelectTrigger aria-labelledby="freshness-filter-label">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All dates</SelectItem>
              <SelectItem value="soon">Use soon · 0–7 days</SelectItem>
              <SelectItem value="past">Past estimate</SelectItem>
              <SelectItem value="later">More than 7 days</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <ToggleGroup
        type="single"
        value={view}
        onValueChange={(value) => {
          if (value === 'list' || value === 'cards') onViewChange(value);
        }}
        aria-label="Pantry view"
        className="view-toggle"
      >
        <ToggleGroupItem value="list" aria-label="List view">
          <List size={18} />
          List
        </ToggleGroupItem>
        <ToggleGroupItem value="cards" aria-label="Cards view">
          <LayoutGrid size={18} />
          Cards
        </ToggleGroupItem>
      </ToggleGroup>
    </div>
  );
}
