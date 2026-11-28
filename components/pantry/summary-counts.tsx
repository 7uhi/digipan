import { CalendarClock, Clock3, Package } from 'lucide-react';
import { filterPantry, type FreshnessFilter, type Item } from '@/lib/pantry';

type Props = {
  items: Item[];
  date: string;
  loaded: boolean;
  activeFilter: FreshnessFilter | null;
  onSelect: (filter: FreshnessFilter) => void;
};

export function SummaryCounts({ items, date, loaded, activeFilter, onSelect }: Props) {
  // Counts always describe the whole inventory, not the current filters.
  const summary = [
    { filter: 'all' as const, label: 'In pantry', count: items.length, icon: Package, tone: '' },
    { filter: 'soon' as const, label: 'Use soon', count: filterPantry(items, 'all', 'soon', date).length, icon: Clock3, tone: 'amber' },
    { filter: 'past' as const, label: 'Past estimate', count: filterPantry(items, 'all', 'past', date).length, icon: CalendarClock, tone: 'rose' },
  ];
  return (
    <div className="overview summary-counts" role="group" aria-label="Filter by pantry summary">
      {summary.map(({ filter, label, count, icon: Icon, tone }) => (
        <button
          key={filter}
          className="summary-button"
          disabled={!loaded}
          aria-pressed={activeFilter === filter}
          onClick={() => onSelect(filter)}
        >
          <span className={`overview-icon ${tone}`}>
            <Icon size={21} />
          </span>
          <span className="summary-copy">
            <strong>{loaded ? count : '—'}</strong>
            <span className="summary-label">{label}</span>
          </span>
        </button>
      ))}
    </div>
  );
}
