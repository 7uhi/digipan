'use client';

import { useState } from 'react';
import { ArrowUpRight, Check, Clock3, Plus } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import {
  FOODS,
  SOURCE,
  addDays,
  foodKey,
  formatDate,
  readUnitPreferences,
  remaining,
  suggestedUnit,
  today,
  type Item,
  type Location,
  type UnitPreferences,
} from '@/lib/pantry';
import { LOCATIONS } from './shared';
import { UnitPicker } from './unit-picker';

type Mode = 'duration' | 'date';
type Draft = {
  name: string;
  quantity: string;
  unit: string;
  location: Location;
  purchased: string;
  days: string;
  target: string;
  mode: Mode;
  /** True while `days` holds the catalog suggestion rather than the user's own number. */
  suggested: boolean;
};

function initialDraft(item: Item | null): Draft {
  if (!item) {
    return { name: '', quantity: '1', unit: 'items', location: 'Fridge', purchased: today(), days: '', target: '', mode: 'duration', suggested: false };
  }
  return {
    name: item.name,
    quantity: String(item.quantity),
    unit: item.unit,
    location: item.location,
    purchased: item.purchased,
    days: String(remaining(item.target, item.purchased)),
    target: item.target,
    mode: 'date',
    suggested: false,
  };
}

function findFood(name: string) {
  return FOODS.find((f) => f.name.toLowerCase() === name.toLowerCase());
}

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The item being edited, or null when adding. */
  item: Item | null;
  items: Item[];
  date: string;
  disabled: boolean;
  /** Saves the item; throws a user-facing Error if it cannot. */
  onSave: (item: Item, replacingId: string | null) => void;
};

export function ItemFormSheet({ open, onOpenChange, item, ...formProps }: Props) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="grocery-sheet">
        <SheetHeader>
          <p className="eyebrow">MAKE ROOM FOR SOMETHING GOOD</p>
          <SheetTitle className="sheet-title">{item ? 'Edit item' : 'Add groceries'}</SheetTitle>
          <SheetDescription>Each purchase gets its own freshness countdown.</SheetDescription>
        </SheetHeader>
        {/* Sheet content unmounts when closed, so the draft resets on every open. */}
        <ItemForm item={item} {...formProps} />
      </SheetContent>
    </Sheet>
  );
}

function ItemForm({ item, items, date, disabled, onSave }: Omit<Props, 'open' | 'onOpenChange'>) {
  const [draft, setDraft] = useState(() => initialDraft(item));
  const [formError, setFormError] = useState('');
  const editing = item !== null;
  const food = findFood(draft.name);
  const targetPreview =
    draft.mode === 'date' ? draft.target : draft.days.trim() ? addDays(draft.purchased, Number(draft.days)) : '';

  function changeName(name: string) {
    let preferences: UnitPreferences = {};
    try {
      preferences = readUnitPreferences(localStorage);
    } catch {
      // Adding items still works if preferences cannot be read.
    }
    const match = findFood(name);
    setDraft((d) => ({
      ...d,
      name,
      ...(foodKey(d.name) !== foodKey(name) ? { unit: suggestedUnit(name, preferences, items) } : {}),
      ...(match && d.location === 'Fridge' && d.mode === 'duration'
        ? { days: String(match.days), suggested: true }
        : d.suggested
          ? { days: '', suggested: false }
          : {}),
    }));
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const next: Item = {
      id: item?.id ?? crypto.randomUUID(),
      name: draft.name.trim(),
      quantity: Number(draft.quantity),
      unit: draft.unit.trim(),
      location: draft.location,
      purchased: draft.purchased,
      target: targetPreview,
    };
    try {
      onSave(next, item?.id ?? null);
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Check the item details.');
    }
  }

  return (
    <form onSubmit={submit} className="grocery-form">
      <label>
        Item name
        <input
          required
          maxLength={100}
          value={draft.name}
          onChange={(e) => changeName(e.target.value)}
          placeholder="e.g. Eggs, green onions, rice"
          autoComplete="off"
        />
      </label>
      {!editing && !draft.name && (
        <div className="quick-add">
          <span>QUICK PICKS</span>
          <div>
            {FOODS.slice(0, 4).map((f) => (
              <button type="button" key={f.name} onClick={() => changeName(f.name)}>
                {f.name}
                <Plus size={14} />
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="form-row">
        <label>
          Quantity
          <input
            type="number"
            required
            min="0.000001"
            step="any"
            inputMode="decimal"
            value={draft.quantity}
            onChange={(e) => setDraft({ ...draft, quantity: e.target.value })}
          />
        </label>
        <UnitPicker key={foodKey(draft.name)} value={draft.unit} onChange={(unit) => setDraft((d) => ({ ...d, unit }))} />
      </div>
      <div className="field">
        <label id="location-label">Keep it in</label>
        <Select
          value={draft.location}
          onValueChange={(v) =>
            setDraft((d) => ({ ...d, location: v as Location, ...(d.suggested ? { days: '', suggested: false } : {}) }))
          }
        >
          <SelectTrigger aria-labelledby="location-label">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {LOCATIONS.map((l) => (
              <SelectItem key={l} value={l}>
                {l}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <label>
        Purchase date
        <input
          type="date"
          required
          max={date || today()}
          value={draft.purchased}
          onChange={(e) => setDraft({ ...draft, purchased: e.target.value })}
        />
      </label>
      <div className="freshness-fields">
        <div className="field">
          <label id="date-mode-label">Freshness estimate</label>
          <Select
            value={draft.mode}
            onValueChange={(value) => {
              const mode = value as Mode;
              setDraft((d) => ({ ...d, mode, suggested: false, target: mode === 'date' ? targetPreview : d.target }));
            }}
          >
            <SelectTrigger aria-labelledby="date-mode-label">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="duration">Days from purchase</SelectItem>
              <SelectItem value="date">Enter a package or target date</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {draft.mode === 'duration' ? (
          <label>
            Estimated shelf life (days)
            <input
              type="number"
              required
              min="0"
              max="36500"
              step="1"
              value={draft.days}
              onChange={(e) => setDraft({ ...draft, days: e.target.value, suggested: false })}
              placeholder="Enter number of days"
            />
          </label>
        ) : (
          <label>
            Package or target date
            <input
              type="date"
              required
              min={draft.purchased}
              value={draft.target}
              onChange={(e) => setDraft({ ...draft, target: e.target.value, suggested: false })}
            />
          </label>
        )}
        {food && draft.location === 'Fridge' ? (
          <div className="source-note">
            <p>
              {food.condition}, at 40°F / 4°C or below. Suggested starting point: {food.days}{' '}
              {food.days === 1 ? 'day' : 'days'}.
            </p>
            <a href={food.source ?? SOURCE} target="_blank" rel="noreferrer">
              {food.sourceName ?? 'FoodSafety.gov'} storage guidance <ArrowUpRight size={14} />
            </a>
            {draft.mode === 'duration' && (
              <button type="button" onClick={() => setDraft({ ...draft, days: String(food.days), suggested: true })}>
                Use this estimate
              </button>
            )}
          </div>
        ) : (
          <p className="help-text">Use the package guidance or enter your own estimate for this storage location.</p>
        )}
        {targetPreview && (
          <p className="estimate-preview">
            <Clock3 size={17} />
            Estimated date: <strong>{formatDate(targetPreview)}</strong>
          </p>
        )}
      </div>
      <p className="help-text">
        Estimates assume the stated storage conditions. Follow package instructions; a countdown cannot tell whether food
        is safe.
      </p>
      {formError && (
        <p role="alert" className="form-error">
          {formError}
        </p>
      )}
      <button type="submit" className="primary save-button" disabled={disabled}>
        {editing ? <Check size={19} /> : <Plus size={19} />} {editing ? 'Save changes' : 'Add to pantry'}
      </button>
    </form>
  );
}
