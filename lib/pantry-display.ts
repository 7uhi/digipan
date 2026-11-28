// How the pantry is presented: freshness labels, tones, and the home screen groups.
// Pure helpers on top of lib/pantry.ts, unit tested in tests/display.test.mjs.
import { remaining, type Item } from './pantry.ts';

export type Tone = 'over' | 'soon' | 'later';

export function toneOf(days: number): Tone {
  return days < 0 ? 'over' : days <= 7 ? 'soon' : 'later';
}

function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? '' : 's'}`;
}

/** A short span of time: "2 days", "3 weeks", "4 months", "1 year". */
export function formatSpan(days: number) {
  if (days < 14) return plural(days, 'day');
  if (days < 60) return plural(Math.round(days / 7), 'week');
  if (days < 365) return plural(Math.round(days / 30), 'month');
  return plural(Math.round(days / 365), 'year');
}

/** The pill on a pantry row: "Today", "2 days", "1 day over". */
export function freshnessPill(days: number) {
  if (days < 0) return `${formatSpan(-days)} over`;
  if (days === 0) return 'Today';
  return formatSpan(days);
}

/** The headline on the item sheet: "2 days left", "Use today", "1 day over". */
export function freshnessHeadline(days: number) {
  if (days < 0) return `${formatSpan(-days)} over`;
  if (days === 0) return 'Use today';
  return `${formatSpan(days)} left`;
}

/** Share of the estimate still left, from 1 (just bought) to 0 (due or past). */
export function freshnessLeft(item: Item, date: string) {
  const total = remaining(item.target, item.purchased);
  const left = remaining(item.target, date);
  if (!Number.isFinite(left) || left <= 0) return 0;
  if (!(total > 0)) return 1;
  return Math.min(1, left / total);
}

/** "Nov 26", or "Nov 26, 2025" outside the current year. */
export function shortDate(value: string, date: string) {
  const sameYear = value.slice(0, 4) === date.slice(0, 4);
  return new Date(value + 'T12:00:00').toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' }),
  });
}

/**
 * Splits items (already filtered and sorted soonest first) into the home screen groups:
 * the single most urgent item due today or earlier, then everything else within a week
 * (including other overdue items), then later.
 */
export function groupPantry(items: Item[], date: string) {
  const first = items[0];
  const hero = first && remaining(first.target, date) <= 0 ? first : null;
  const rest = hero ? items.slice(1) : items;
  return {
    hero,
    thisWeek: rest.filter((item) => remaining(item.target, date) <= 7),
    later: rest.filter((item) => remaining(item.target, date) > 7),
  };
}

const PRESET_DAYS = [3, 7, 14, 30];

/** The "Good for" chips, in days. A catalog suggestion that isn't a preset replaces the nearest one. */
export function goodForChoices(suggested: number | null) {
  if (suggested === null || PRESET_DAYS.includes(suggested)) return PRESET_DAYS;
  let nearest = 0;
  PRESET_DAYS.forEach((days, index) => {
    if (Math.abs(days - suggested) < Math.abs(PRESET_DAYS[nearest] - suggested)) nearest = index;
  });
  return PRESET_DAYS.map((days, index) => (index === nearest ? suggested : days)).sort((a, b) => a - b);
}

export function goodForLabel(days: number) {
  return days === 7 ? '1 week' : days === 30 ? '1 month' : formatSpan(days);
}
