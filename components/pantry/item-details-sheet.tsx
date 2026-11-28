import { Check, Minus, Pencil, Trash2 } from 'lucide-react';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { formatDate, formatQuantity, type Item } from '@/lib/pantry';
import type { ItemActions } from './pantry-cards';
import { FreshnessNote } from './shared';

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
    <Sheet open={!!item} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        className="grocery-sheet"
        onCloseAutoFocus={(event) => {
          const target = returnFocusTo();
          if (target?.isConnected) {
            event.preventDefault();
            target.focus();
          }
        }}
      >
        {item && (
          <>
            <SheetHeader>
              <p className="eyebrow">IN YOUR PANTRY</p>
              <SheetTitle className="sheet-title detail-title">{item.name}</SheetTitle>
              <SheetDescription>
                {formatQuantity(item.quantity, item.unit)} · {item.location}
              </SheetDescription>
            </SheetHeader>
            <div className="item-details">
              <FreshnessNote target={item.target} date={date} iconSize={17} />
              <dl className="detail-dates">
                <div>
                  <dt>Purchased</dt>
                  <dd>{formatDate(item.purchased)}</dd>
                </div>
                <div>
                  <dt>Estimated date</dt>
                  <dd>{formatDate(item.target)}</dd>
                </div>
              </dl>
              <button className="primary" disabled={disabled} onClick={() => onEdit(item)}>
                <Pencil size={18} />
                Edit item
              </button>
              <div className="detail-actions">
                <button disabled={disabled} onClick={() => onUseOne(item)}>
                  <Minus size={18} />
                  Used one
                </button>
                <button disabled={disabled} onClick={() => onFinish(item)}>
                  <Check size={18} />
                  Finished
                </button>
                <button disabled={disabled} onClick={() => onDiscard(item)}>
                  <Trash2 size={18} />
                  Threw away
                </button>
              </div>
              <p className="help-text">Freshness dates are estimates, not a guarantee of food safety.</p>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
