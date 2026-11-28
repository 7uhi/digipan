import { ChevronRight } from 'lucide-react';
import { formatQuantity, type Item } from '@/lib/pantry';
import { LOCATION_ICONS, itemStatus } from './shared';

type Props = {
  items: Item[];
  date: string;
  onOpen: (item: Item, origin: HTMLButtonElement) => void;
};

export function PantryList({ items, date, onOpen }: Props) {
  return (
    <ul className="pantry-list" aria-label="Pantry items">
      {items.map((item) => {
        const status = itemStatus(item.target, date);
        const Icon = LOCATION_ICONS[item.location];
        return (
          <li key={item.id}>
            <button className="pantry-row" aria-haspopup="dialog" onClick={(event) => onOpen(item, event.currentTarget)}>
              <span className="row-main">
                <span className="row-title">{item.name}</span>
                <span className="row-meta">
                  {formatQuantity(item.quantity, item.unit)}
                  <span aria-hidden="true"> · </span>
                  <Icon size={14} />
                  {item.location}
                </span>
              </span>
              <span className={`row-freshness ${status.tone}`}>
                <span className="sr-only">{status.label}: </span>
                {status.detail}
              </span>
              <ChevronRight size={18} className="row-chevron" />
            </button>
          </li>
        );
      })}
    </ul>
  );
}
