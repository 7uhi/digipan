import { Check, Minus, Pencil, Trash2 } from 'lucide-react';
import { formatDate, formatQuantity, type Item } from '@/lib/pantry';
import { FreshnessNote, LOCATION_ICONS, itemStatus } from './shared';

export type ItemActions = {
  onEdit: (item: Item) => void;
  onUseOne: (item: Item) => void;
  onFinish: (item: Item) => void;
  onDiscard: (item: Item) => void;
};

type Props = ItemActions & { items: Item[]; date: string; disabled: boolean };

export function PantryCards({ items, date, disabled, onEdit, onUseOne, onFinish, onDiscard }: Props) {
  return (
    <div className="card-grid">
      {items.map((item) => {
        const Icon = LOCATION_ICONS[item.location];
        return (
          <article className="pantry-card" key={item.id}>
            <div className="card-top">
              <div className={`item-symbol ${itemStatus(item.target, date).tone}`}>
                <Icon size={23} />
              </div>
              <div className="item-heading">
                <h3>{item.name}</h3>
                <p>
                  {formatQuantity(item.quantity, item.unit)} <span>·</span> {item.location}
                </p>
              </div>
              <button className="icon-button" aria-label={`Edit ${item.name}`} onClick={() => onEdit(item)} disabled={disabled}>
                <Pencil size={18} />
              </button>
            </div>
            <FreshnessNote target={item.target} date={date} />
            <p className="item-dates">
              Bought {formatDate(item.purchased)} <span>·</span> Estimate {formatDate(item.target)}
            </p>
            <div className="card-actions">
              <button onClick={() => onUseOne(item)} disabled={disabled}>
                <Minus size={16} />
                Used one
              </button>
              <button onClick={() => onFinish(item)} disabled={disabled}>
                <Check size={16} />
                Finished
              </button>
              <button className="discard" onClick={() => onDiscard(item)} aria-label={`Threw away ${item.name}`} disabled={disabled}>
                <Trash2 size={16} />
                <span>Threw away</span>
              </button>
            </div>
          </article>
        );
      })}
    </div>
  );
}
