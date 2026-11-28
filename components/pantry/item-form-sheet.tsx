'use client';

import { useState } from 'react';
import { ArrowUpRight, Info, Minus, Plus } from 'lucide-react';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import {
  FOODS,
  SOURCE,
  addDays,
  foodKey,
  readUnitPreferences,
  remaining,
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
  location: Location;
  purchased: string;
  days: string;
  target: string;
  mode: Mode;
  /** True while `days` holds the catalog suggestion rather than the user's own choice. */
  suggested: boolean;
  /** True when "Other" is chosen: a custom number of days or an exact date. */
  other: boolean;
};

function findFood(name: string) {
  return FOODS.find((f) => foodKey(f.name) === foodKey(name));
}

/** Catalog suggestions only cover the fridge. */
function suggestionFor(food: Food | undefined, location: Location) {
  return food && location === 'Fridge' ? food.days : null;
}

function initialDraft(item: Item | null): Draft {
  if (!item) {
    return { name: '', quantity: '1', unit: 'items', location: 'Fridge', purchased: today(), days: '', target: '', mode: 'duration', suggested: false, other: false };
  }
  const days = remaining(item.target, item.purchased);
  const onChip = goodForChoices(suggestionFor(findFood(item.name), item.location)).includes(days);
  return {
    name: item.name,
    quantity: String(item.quantity),
    unit: item.unit,
    location: item.location,
    purchased: item.purchased,
    days: String(days),
    target: item.target,
    mode: onChip ? 'duration' : 'date',
    suggested: false,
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
  onSave: (item: Item, replacingId: string | null) => void;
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
  const [draft, setDraft] = useState(() => initialDraft(item));
  const [formError, setFormError] = useState('');
  const [showSource, setShowSource] = useState(false);
  const editing = item !== null;
  const food = findFood(draft.name);
  const suggestion = suggestionFor(food, draft.location);
  const choices = goodForChoices(suggestion);
  const targetPreview =
    draft.mode === 'date' ? draft.target : draft.days.trim() ? addDays(draft.purchased, Number(draft.days)) : '';
  const quantity = Number(draft.quantity);
  const now = date || today();
  const term = foodKey(draft.name);
  const picks = editing || food ? [] : FOODS.filter((f) => foodKey(f.name).includes(term)).slice(0, 4);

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
      // When editing, the saved date stays until Good for is changed on purpose.
      ...(!editing && match && d.location === 'Fridge' && d.mode === 'duration'
        ? { days: String(match.days), suggested: true, other: false }
        : d.suggested
          ? { days: '', suggested: false }
          : {}),
    }));
  }

  function changeLocation(location: Location) {
    setDraft((d) => {
      const days = suggestionFor(findFood(d.name), location);
      if (days !== null && d.mode === 'duration' && (d.suggested || !d.days.trim())) {
        return { ...d, location, days: String(days), suggested: true, other: false };
      }
      return { ...d, location, ...(d.suggested ? { days: '', suggested: false } : {}) };
    });
  }

  function chooseDays(days: number) {
    setDraft((d) => ({ ...d, mode: 'duration', days: String(days), other: false, suggested: days === suggestion }));
  }

  function changeQuantity(step: number) {
    const current = Number.isFinite(quantity) ? quantity : 0;
    const next = Math.round((current + step) * 1000000) / 1000000;
    if (next > 0) setDraft((d) => ({ ...d, quantity: String(next) }));
  }

  function submit(event: React.FormEvent) {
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
    try {
      onSave(next, item?.id ?? null);
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Check the item details.');
    }
  }

  const boughtLabel =
    draft.purchased === now ? 'today' : addDays(draft.purchased, 1) === now ? 'yesterday' : draft.purchased ? shortDate(draft.purchased, now) : 'pick a date';
  const saveLabel = editing ? 'Save' : draft.name.trim() ? `Add ${draft.name.trim().toLowerCase()}` : 'Add';

  return (
    <form onSubmit={submit} className="item-form">
      <label className="name-field">
        <FoodIcon name={draft.name} location={draft.location} size="lg" />
        <span className="sr-only">Item name</span>
        <input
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
          {picks.map((f) => (
            <button type="button" key={f.name} className="chip small" onClick={() => changeName(f.name)}>
              {f.name}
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
            min="0.000001"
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
        <UnitPicker key={foodKey(draft.name)} value={draft.unit} onChange={(unit) => setDraft((d) => ({ ...d, unit }))} />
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
              onClick={() => changeLocation(place)}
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
          const selected = !draft.other && draft.mode === 'duration' && draft.days.trim() !== '' && Number(draft.days) === days;
          const isSuggestion = days === suggestion;
          return (
            <button
              type="button"
              key={days}
              role="radio"
              aria-checked={selected}
              className={`chip${isSuggestion ? ' suggested' : ''}`}
              onClick={() => chooseDays(days)}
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
          aria-checked={draft.other}
          className="chip"
          onClick={() => setDraft((d) => ({ ...d, other: true, suggested: false }))}
        >
          Other
        </button>
      </div>

      {draft.other && (
        <div className="other-panel">
          <div className="segmented" role="radiogroup" aria-label="Estimate by">
            {(['duration', 'date'] as const).map((mode) => (
              <button
                type="button"
                key={mode}
                role="radio"
                aria-checked={draft.mode === mode}
                onClick={() => setDraft((d) => ({ ...d, mode, target: mode === 'date' ? targetPreview : d.target }))}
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
                value={draft.days}
                onChange={(e) => setDraft({ ...draft, days: e.target.value, suggested: false })}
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
                value={draft.target}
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

      {formError && (
        <p role="alert" className="form-error">
          {formError}
        </p>
      )}
      <button type="submit" className="primary-button save-button" disabled={disabled}>
        {!editing && <Plus size={20} strokeWidth={2.8} aria-hidden="true" />}
        <span>{saveLabel}</span>
      </button>
    </form>
  );
}
