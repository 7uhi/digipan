import { Check } from 'lucide-react';
import { formatQuantity, type Item } from '@/lib/pantry';
import { FoodIcon } from './food-icon';
import { FreshnessPill, itemStatus, type ItemActions } from './shared';

type OpenItem = (item: Item, origin: HTMLButtonElement) => void;

export function PantrySection({ title, items, date, count, onOpen }: { title: string; items: Item[]; date: string; count?: boolean; onOpen: OpenItem }) {
  if (!items.length) return null;
  const id = `section-${title.toLowerCase().replace(/\s+/g, '-')}`;
  return (
    <section className="pantry-section" aria-labelledby={id}>
      <div className="section-heading">
        <h2 id={id}>{title}</h2>
        {count && (
          <span className="count-badge" aria-label={`${items.length} ${items.length === 1 ? 'item' : 'items'}`}>
            {items.length}
          </span>
        )}
      </div>
      <ul className="pantry-rows">
        {items.map((item) => (
          <li key={item.id}>
            <button className="pantry-row" aria-haspopup="dialog" onClick={(event) => onOpen(item, event.currentTarget)}>
              <FoodIcon name={item.name} location={item.location} />
              <span className="row-text">
                <span className="row-name">{item.name}</span>
                <span className="row-qty">{formatQuantity(item.quantity, item.unit)}</span>
              </span>
              <FreshnessPill target={item.target} date={date} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The single most urgent item due today or earlier, with quick actions. */
export function UseTodayCard({ item, date, disabled, onOpen, onUseOne, onDiscard }: { item: Item; date: string; disabled: boolean; onOpen: OpenItem } & Pick<ItemActions, 'onUseOne' | 'onDiscard'>) {
  const { tone, pill } = itemStatus(item.target, date);
  return (
    <section className="use-today" aria-label="Use today">
      <button className="use-today-item" aria-haspopup="dialog" onClick={(event) => onOpen(item, event.currentTarget)}>
        <FoodIcon name={item.name} location={item.location} />
        <span className="row-text">
          <span className="row-name">{item.name}</span>
          <span className="row-qty">{formatQuantity(item.quantity, item.unit)}</span>
        </span>
        <span className={`pill ${tone === 'over' ? 'over' : 'today'}`}>{pill}</span>
      </button>
      <div className="use-today-actions">
        <button className="used-button" disabled={disabled} onClick={() => onUseOne(item)} aria-label={`Used one ${item.name}`}>
          <Check size={18} strokeWidth={2.6} aria-hidden="true" />
          Used it
        </button>
        <button className="toss-button" disabled={disabled} onClick={() => onDiscard(item)} aria-label={`Toss ${item.name}`}>
          Toss
        </button>
      </div>
    </section>
  );
}

