'use client';

import { useRef, useState } from 'react';
import { ArrowUpRight, Info, Minus, Plus } from 'lucide-react';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import {
  FOODS,
  SOURCE,
  addDays,
  foodKey,
  readUnitPreferences,
  remaining,
  stepQuantity,
  suggestedUnit,
  today,
  type Item,
  type Location,
  type UnitPreferences,
} from '@/lib/pantry';
import { goodForChoices, goodForLabel, shortDate } from '@/lib/pantry-display';
import { FoodIcon } from './food-icon';
import { LOCATION_ICONS, LOCATIONS } from './shared';
import { UnitPicker } from './unit-picker';
import './batch.css';

/** The four-point star that marks a catalog suggestion. */
function Sparkle() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4z" />
    </svg>
  );
}

type Mode = 'duration' | 'date';
type Food = (typeof FOODS)[number];
type Draft = {
  name: string;
  quantity: string;
  unit: string;
  manualUnit: boolean;
  location: Location;
  purchased: string;
  /** An unset value follows the catalog. An explicitly cleared field stays blank. */
  days?: string;
  target?: string;
  mode: Mode;
  /** True when "Other" is chosen: a custom number of days or an exact date. */
  other: boolean;
};

function findFood(name: string) {
  return FOODS.find((f) => foodKey(f.name) === foodKey(name));
}

function quickPicks(items: Item[], term: string) {
  const picks = new Map<string, string>();
  for (const { name } of [...items.slice().reverse(), ...FOODS]) {
    const key = foodKey(name);
    if (key.includes(term) && key !== term && !picks.has(key)) picks.set(key, name);
    if (picks.size === 4) break;
  }
  return [...picks.values()];
}

/** Catalog suggestions only cover the fridge. */
function suggestionFor(food: Food | undefined, location: Location) {
  return food && location === 'Fridge' ? food.days : null;
}

function initialDraft(item: Item | null): Draft {
  if (!item) {
    return { name: '', quantity: '1', unit: 'items', manualUnit: false, location: 'Fridge', purchased: today(), mode: 'duration', other: false };
  }
  const days = remaining(item.target, item.purchased);
  const onChip = goodForChoices(suggestionFor(findFood(item.name), item.location)).includes(days);
  return {
    name: item.name,
    quantity: String(item.quantity),
    unit: item.unit,
    manualUnit: true,
    location: item.location,
    purchased: item.purchased,
    days: String(days),
    target: onChip ? undefined : item.target,
    mode: onChip ? 'duration' : 'date',
    other: !onChip,
  };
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
  onSave: (item: Item, replacingId: string | null, another: boolean) => void;
};

export function ItemFormSheet({ open, onOpenChange, item, ...formProps }: Props) {
  return (
    <BottomSheet
      open={open}
      onOpenChange={onOpenChange}
      title={item ? `Edit ${item.name}` : 'Add groceries'}
      className="form-sheet"
      // When editing, don't raise the keyboard straight away.
      focusSheet={item !== null}
    >
      {/* Sheet content unmounts when closed, so the draft resets on every open. */}
      <ItemForm item={item} {...formProps} />
    </BottomSheet>
  );
}

function ItemForm({ item, items, date, disabled, onSave }: Omit<Props, 'open' | 'onOpenChange'>) {
  const nameInput = useRef<HTMLInputElement>(null);
  const [batch, setBatch] = useState({ count: 0, last: '' });
  const [draft, setDraft] = useState(() => initialDraft(item));
  const [formError, setFormError] = useState('');
  const [showSource, setShowSource] = useState(false);
  const editing = item !== null;
  const food = findFood(draft.name);
  const suggestion = suggestionFor(food, draft.location);
  const choices = goodForChoices(suggestion);
  const duration = draft.days ?? String(suggestion ?? '');
  const other = draft.other || (duration !== '' && !choices.includes(Number(duration)));
  const targetPreview = draft.target ?? (duration ? addDays(draft.purchased, Number(duration)) : '');
  const quantity = Number(draft.quantity);
  const now = date || today();
  const term = foodKey(draft.name);
  const picks = editing || food ? [] : quickPicks(items, term);

  function changeName(name: string) {
    if (draft.manualUnit || term === foodKey(name)) {
      setDraft({ ...draft, name });
      return;
    }
    let preferences: UnitPreferences = {};
    try {
      preferences = readUnitPreferences(localStorage);
    } catch {
      // Adding items still works if preferences cannot be read.
    }
    setDraft({ ...draft, name, unit: suggestedUnit(name, preferences, items) });
  }

  function changeMode(mode: Mode) {
    if (mode === draft.mode) return;
    if (mode === 'duration' && draft.target !== undefined) {
      const days = remaining(draft.target, draft.purchased);
      setDraft({ ...draft, mode, other: true, days: days >= 0 ? String(days) : '', target: undefined });
    } else {
      setDraft({ ...draft, mode, other: true });
    }
  }

  function changeQuantity(step: 1 | -1) {
    const current = Number.isFinite(quantity) ? quantity : 0;
    const next = stepQuantity(current, step);
    if (next > 0) setDraft((d) => ({ ...d, quantity: String(next) }));
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError('');
    if (!targetPreview) {
      setFormError(draft.mode === 'date' ? 'Choose the package date.' : 'Choose how long it’s good for.');
      return;
    }
    const next: Item = {
      id: item?.id ?? crypto.randomUUID(),
      name: draft.name.trim(),
      quantity,
      unit: draft.unit.trim(),
      location: draft.location,
      purchased: draft.purchased,
      target: targetPreview,
    };
    const another = !editing && (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'another';
    try {
      onSave(next, item?.id ?? null, another);
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Check the item details.');
      return;
    }
    if (!another) return;
    setBatch({ count: batch.count + 1, last: next.name });
    setDraft({ ...initialDraft(null), location: next.location, purchased: next.purchased });
    setShowSource(false);
    nameInput.current?.focus();
    const body = event.currentTarget.closest('.sheet-body');
    if (body) body.scrollTop = 0;
  }

  const boughtLabel =
    draft.purchased === now ? 'today' : addDays(draft.purchased, 1) === now ? 'yesterday' : draft.purchased ? shortDate(draft.purchased, now) : 'pick a date';
  const saveLabel = editing ? 'Save' : draft.name.trim() ? `Add ${draft.name.trim().toLowerCase()}` : 'Add';

  return (
    <form onSubmit={submit} className="item-form">
      <p className="batch-status" role="status">
        {batch.count > 0 && `${batch.last} added · ${batch.count} saved this session`}
      </p>
      <label className="name-field">
        <FoodIcon name={draft.name} location={draft.location} size="lg" />
        <span className="sr-only">Item name</span>
        <input
          ref={nameInput}
          required
          maxLength={100}
          value={draft.name}
          onChange={(e) => changeName(e.target.value)}
          placeholder="What is it?"
          autoComplete="off"
          enterKeyHint="done"
        />
      </label>
      {picks.length > 0 && (
        <div className="quick-picks" role="group" aria-label="Suggestions">
          {picks.map((name) => (
            <button type="button" key={name} className="chip small" onClick={() => changeName(name)}>
              <span>{name}</span>
            </button>
          ))}
        </div>
      )}

      <h3 className="form-label" id="quantity-label">
        How many
      </h3>
      <div className="quantity-row">
        <div className="stepper" role="group" aria-labelledby="quantity-label">
          <button type="button" aria-label="One fewer" onClick={() => changeQuantity(-1)} disabled={!(quantity > 1)}>
            <Minus size={20} strokeWidth={2.6} aria-hidden="true" />
          </button>
          <input
            type="number"
            required
            min="0"
            step="any"
            inputMode="decimal"
            aria-label="Quantity"
            value={draft.quantity}
            onChange={(e) => setDraft({ ...draft, quantity: e.target.value })}
          />
          <button type="button" aria-label="One more" onClick={() => changeQuantity(1)}>
            <Plus size={20} strokeWidth={2.6} aria-hidden="true" />
          </button>
        </div>
        <UnitPicker key={draft.manualUnit ? 'manual' : term} value={draft.unit} onChange={(unit) => setDraft((d) => ({ ...d, unit, manualUnit: true }))} />
      </div>

      <h3 className="form-label" id="location-label">
        Where
      </h3>
      <div className="tile-row" role="radiogroup" aria-labelledby="location-label">
        {LOCATIONS.map((place) => {
          const Icon = LOCATION_ICONS[place];
          return (
            <button
              type="button"
              key={place}
              role="radio"
              aria-checked={draft.location === place}
              className="place-tile"
              onClick={() => setDraft({ ...draft, location: place })}
            >
              <Icon size={26} strokeWidth={1.8} aria-hidden="true" />
              {place}
            </button>
          );
        })}
      </div>

      <div className="form-label-row">
        <h3 className="form-label" id="good-for-label">
          Good for
        </h3>
        {food && suggestion !== null && (
          <button
            type="button"
            className="info-button"
            aria-expanded={showSource}
            aria-controls="suggestion-source"
            aria-label="About this suggestion"
            onClick={() => setShowSource((s) => !s)}
          >
            <Info size={18} aria-hidden="true" />
          </button>
        )}
      </div>
      {food && suggestion !== null && showSource && (
        <p className="source-line" id="suggestion-source">
          {food.condition}, at 40°F / 4°C or below.{' '}
          <a href={food.source ?? SOURCE} target="_blank" rel="noreferrer">
            {food.sourceName ?? 'FoodSafety.gov'}
            <ArrowUpRight size={14} aria-hidden="true" />
          </a>
        </p>
      )}
      <div className="good-for" role="radiogroup" aria-labelledby="good-for-label">
        {choices.map((days) => {
          const selected = !other && Number(duration) === days;
          const isSuggestion = days === suggestion;
          return (
            <button
              type="button"
              key={days}
              role="radio"
              aria-checked={selected}
              className={`chip${isSuggestion ? ' suggested' : ''}`}
              onClick={() => setDraft({ ...draft, mode: 'duration', days: String(days), target: undefined, other: false })}
              aria-label={isSuggestion ? `${goodForLabel(days)}, suggested` : undefined}
            >
              {isSuggestion && <Sparkle />}
              {goodForLabel(days)}
            </button>
          );
        })}
        <button
          type="button"
          role="radio"
          aria-checked={other}
          className="chip"
          onClick={() => setDraft({ ...draft, other: true })}
        >
          Other
        </button>
      </div>

      {other && (
        <div className="other-panel">
          <div className="segmented" role="radiogroup" aria-label="Estimate by">
            {(['duration', 'date'] as const).map((mode) => (
              <button
                type="button"
                key={mode}
                role="radio"
                aria-checked={draft.mode === mode}
                onClick={() => changeMode(mode)}
              >
                {mode === 'duration' ? 'Days' : 'Package date'}
              </button>
            ))}
          </div>
          {draft.mode === 'duration' ? (
            <label className="text-field">
              <span>Days from purchase</span>
              <input
                type="number"
                required
                min="0"
                max="36500"
                step="1"
                inputMode="numeric"
                value={duration}
                onChange={(e) => setDraft({ ...draft, days: e.target.value, other: true })}
                placeholder="e.g. 10"
              />
            </label>
          ) : (
            <label className="text-field">
              <span>Package or target date</span>
              <input
                type="date"
                required
                min={draft.purchased}
                value={targetPreview}
                onChange={(e) => setDraft({ ...draft, target: e.target.value })}
              />
            </label>
          )}
        </div>
      )}

      <p className="dates-line">
        Bought{' '}
        <span className="date-trigger">
          {boughtLabel}
          <input
            type="date"
            aria-label="Purchase date"
            required
            max={now}
            value={draft.purchased}
            onClick={(e) => {
              try {
                e.currentTarget.showPicker();
              } catch {
                // Older browsers open their own picker.
              }
            }}
            onChange={(e) => setDraft({ ...draft, purchased: e.target.value })}
          />
        </span>
        {targetPreview && (
          <>
            {' '}
            · good until <strong>{shortDate(targetPreview, now)}</strong>
          </>
        )}
      </p>

      <div className="form-submit">
        {formError && (
          <p role="alert" className="form-error">
            {formError}
          </p>
        )}
        <div className={editing ? undefined : 'button-pair'}>
          <button type="submit" className="primary-button save-button" disabled={disabled}>
            {!editing && <Plus size={20} strokeWidth={2.8} aria-hidden="true" />}
            <span>{saveLabel}</span>
          </button>
          {!editing && (
            <button type="submit" value="another" className="secondary-button" disabled={disabled}>
              Save &amp; add another
            </button>
          )}
        </div>
      </div>
    </form>
  );
}
