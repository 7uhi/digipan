import test from 'node:test';
import assert from 'node:assert/strict';
import { foodCategory, FOOD_COLORS } from '../lib/food-icons.ts';
import { freshnessPill, freshnessHeadline, freshnessLeft, groupPantry, toneOf, formatSpan, goodForChoices, goodForLabel } from '../lib/pantry-display.ts';
import { filterPantry } from '../lib/pantry.ts';

test('food names map to icon categories', () => {
  const cases = {
    Eggs: 'egg', 'Free-range egg': 'egg', Chicken: 'poultry', 'Chicken thighs': 'poultry', 'Ground beef': 'meat',
    Steak: 'meat', 'Hot dogs (unopened)': 'meat', Shrimp: 'fish', Salmon: 'fish', Milk: 'milk', 'Greek yogurt': 'milk',
    Cheddar: 'cheese', 'Cream cheese': 'cheese', Spinach: 'greens', 'Green onions': 'greens', Carrots: 'carrot',
    Apples: 'fruit', Lemons: 'citrus', Rice: 'grain', 'Egg noodles': 'grain', Bread: 'bread', 'Frozen peas': 'frozen',
    'Ice cream': 'frozen', 'Orange juice': 'drink', 'Tomato soup': 'carrot', Chocolate: 'sweet', 'Mystery box': 'other',
  };
  for (const [name, category] of Object.entries(cases)) assert.equal(foodCategory(name), category, name);
  assert.equal(foodCategory('Leftovers', 'Freezer'), 'frozen');
  assert.equal(foodCategory('Leftovers', 'Fridge'), 'other');
  for (const category of Object.values(cases)) assert.match(FOOD_COLORS[category], /^#[0-9A-F]{6}$/);
});

test('freshness pills and headlines', () => {
  assert.equal(freshnessPill(-1), '1 day over');
  assert.equal(freshnessPill(-3), '3 days over');
  assert.equal(freshnessPill(0), 'Today');
  assert.equal(freshnessPill(1), '1 day');
  assert.equal(freshnessPill(2), '2 days');
  assert.equal(freshnessPill(13), '13 days');
  assert.equal(freshnessPill(21), '3 weeks');
  assert.equal(freshnessPill(120), '4 months');
  assert.equal(freshnessPill(300), '10 months');
  assert.equal(formatSpan(400), '1 year');
  assert.equal(freshnessHeadline(2), '2 days left');
  assert.equal(freshnessHeadline(0), 'Use today');
  assert.equal(freshnessHeadline(-1), '1 day over');
  assert.deepEqual([-1, 0, 7, 8].map(toneOf), ['over', 'soon', 'soon', 'later']);
});

test('freshness progress', () => {
  const item = { id: 'a', name: 'Spinach', quantity: 1, unit: 'bags', location: 'Fridge', purchased: '2026-11-26', target: '2026-11-30' };
  assert.equal(freshnessLeft(item, '2026-11-28'), 0.5);
  assert.equal(freshnessLeft(item, '2026-11-26'), 1);
  assert.equal(freshnessLeft(item, '2026-12-01'), 0);
  assert.equal(freshnessLeft({ ...item, target: '2026-11-26' }, '2026-11-26'), 0);
});

test('home groups: one hero due today or earlier, then this week, then later', () => {
  const date = '2026-11-28';
  const make = (name, target) => ({ id: name, name, quantity: 1, unit: 'items', location: 'Fridge', purchased: '2026-11-01', target });
  const items = filterPantry(
    [make('Rice', '2027-09-28'), make('Milk', '2026-12-03'), make('Chicken', '2026-11-27'), make('Fish', '2026-11-26'), make('Eggs', '2026-12-19'), make('Kale', '2026-12-05')],
    'all', 'all', date,
  );
  const groups = groupPantry(items, date);
  assert.equal(groups.hero.name, 'Fish');
  assert.deepEqual(groups.thisWeek.map((i) => i.name), ['Chicken', 'Milk', 'Kale']);
  assert.deepEqual(groups.later.map((i) => i.name), ['Eggs', 'Rice']);
  const none = groupPantry(items.filter((i) => i.target >= date), date);
  assert.equal(none.hero, null);
  assert.deepEqual(none.thisWeek.map((i) => i.name), ['Milk', 'Kale']);
});

test('good-for chips include the catalog suggestion', () => {
  assert.deepEqual(goodForChoices(null), [3, 7, 14, 30]);
  assert.deepEqual(goodForChoices(7), [3, 7, 14, 30]);
  assert.deepEqual(goodForChoices(21), [3, 7, 21, 30]);
  assert.deepEqual(goodForChoices(1), [1, 7, 14, 30]);
  assert.deepEqual([1, 3, 7, 14, 21, 30].map(goodForLabel), ['1 day', '3 days', '1 week', '2 weeks', '3 weeks', '1 month']);
});
