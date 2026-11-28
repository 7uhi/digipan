import { Check, Minus, Pencil, Trash2 } from 'lucide-react';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { formatQuantity, type Item } from '@/lib/pantry';
import { freshnessHeadline, freshnessLeft, shortDate } from '@/lib/pantry-display';
import { FoodIcon } from './food-icon';
import { itemStatus, type ItemActions } from './shared';

type Props = ItemActions & {
  item: Item | undefined;
  date: string;
  disabled: boolean;
  onClose: () => void;
  /** Where focus returns when the sheet closes. */
  returnFocusTo: () => HTMLElement | null;
};

export function ItemDetailsSheet({ item, date, disabled, onClose, returnFocusTo, onEdit, onUseOne, onFinish, onDiscard }: Props) {
  return (
    <BottomSheet
      open={!!item}
      onOpenChange={(open) => !open && onClose()}
      title={item?.name ?? 'Item'}
      onOpenAutoFocus={(event) => event.preventDefault()}
      onCloseAutoFocus={(event) => {
        const target = returnFocusTo();
        if (target?.isConnected) {
          event.preventDefault();
          target.focus();
        }
      }}
    >
      {item && <ItemDetails item={item} date={date} disabled={disabled} actions={{ onEdit, onUseOne, onFinish, onDiscard }} />}
    </BottomSheet>
  );
}

function ItemDetails({ item, date, disabled, actions }: { item: Item; date: string; disabled: boolean; actions: ItemActions }) {
  const { days, tone } = itemStatus(item.target, date);
  const left = freshnessLeft(item, date);
  return (
    <div className="item-sheet">
      <div className="sheet-heading">
        <FoodIcon name={item.name} location={item.location} size="lg" />
        <span>
          <h2>{item.name}</h2>
          <p>
            {formatQuantity(item.quantity, item.unit)} · {item.location}
          </p>
        </span>
        <button className="round-button" disabled={disabled} onClick={() => actions.onEdit(item)} aria-label={`Edit ${item.name}`}>
          <Pencil size={19} aria-hidden="true" />
        </button>
      </div>

      <div className={`freshness-card ${tone}`}>
        <p className="freshness-headline">{freshnessHeadline(days)}</p>
        <div
          className="freshness-bar"
          role="progressbar"
          aria-label="Time left"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(left * 100)}
        >
          <span style={{ width: `${Math.max(left * 100, left > 0 ? 6 : 0)}%` }} />
        </div>
        <div className="freshness-dates">
          <span>Bought {shortDate(item.purchased, date)}</span>
          <span>Until {shortDate(item.target, date)}</span>
        </div>
      </div>

      <div className="tile-row">
        <button className="action-tile" disabled={disabled} onClick={() => actions.onUseOne(item)}>
          <Minus size={24} strokeWidth={2.2} aria-hidden="true" />
          Used one
        </button>
        <button className="action-tile finish" disabled={disabled} onClick={() => actions.onFinish(item)}>
          <Check size={24} strokeWidth={2.4} aria-hidden="true" />
          Finished
        </button>
        <button className="action-tile toss" disabled={disabled} onClick={() => actions.onDiscard(item)}>
          <Trash2 size={24} strokeWidth={2} aria-hidden="true" />
          Toss
        </button>
      </div>
    </div>
  );
}
