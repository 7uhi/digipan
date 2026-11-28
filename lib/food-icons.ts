// Picks a food icon category and pastel color from an item's name.
// Pure and framework-free so it can be unit tested; components/pantry/food-icon.tsx
// maps each category to a lucide-react icon.
import type { Location } from './pantry.ts';

export type FoodCategory =
  | 'egg' | 'poultry' | 'meat' | 'fish' | 'milk' | 'cheese' | 'greens' | 'carrot' | 'fruit'
  | 'citrus' | 'grain' | 'bread' | 'frozen' | 'drink' | 'can' | 'sweet' | 'other';

// Checked in order, so more specific words come first ("frozen peas" is frozen, "egg noodles" is grain).
const RULES: [FoodCategory, RegExp][] = [
  ['frozen', /\b(frozen|ice ?cream|popsicle)/],
  ['grain', /\b(rice|pasta|noodle|spaghetti|oat|cereal|flour|quinoa|couscous|grain|lentil|bean)/],
  ['bread', /\b(bread|bagel|bun|roll|tortilla|baguette|croissant|muffin|pita|wrap)/],
  ['egg', /\beggs?\b/],
  ['poultry', /\b(chicken|turkey|duck|drumstick|wing|poultry)/],
  ['fish', /\b(fish|salmon|tuna|cod|shrimp|prawn|crab|lobster|tilapia|sardine|seafood|scallop)/],
  ['meat', /\b(beef|steak|pork|bacon|ham|sausage|hot ?dog|lamb|mince|meat|salami|chorizo|brisket)/],
  ['cheese', /\b(cheese|cheddar|mozzarella|parmesan|feta|brie|gouda)/],
  ['milk', /\b(milk|yogh?urt|cream|butter|kefir)/],
  ['greens', /\b(spinach|lettuce|kale|salad|greens?|cabbage|herb|basil|parsley|cilantro|arugula|chard|onion|leek|broccoli|cucumber|celery|pea|zucchini|asparagus)/],
  ['carrot', /\b(carrot|potato|beet|radish|parsnip|turnip|squash|pumpkin|tomato|pepper|garlic|mushroom|corn|eggplant|veg)/],
  ['drink', /\b(juice|soda|water|wine|beer|coffee|tea|kombucha)/],
  ['citrus', /\b(lemon|lime|orange|grapefruit|clementine|mandarin)/],
  ['fruit', /\b(apple|pear|banana|berry|berries|grape|peach|plum|cherry|cherries|mango|melon|kiwi|avocado|fruit|pineapple)/],
  ['can', /\b(can|canned|soup|sauce|jam|honey|oil|vinegar|ketchup|mustard|mayo|salsa)/],
  ['sweet', /\b(chocolate|cookie|cake|candy|biscuit|snack|chips)/],
];

export const FOOD_COLORS: Record<FoodCategory, string> = {
  egg: '#FFF1C9', poultry: '#FFE3D8', meat: '#FFDCD6', fish: '#DDEEF6', milk: '#DDECFB',
  cheese: '#FFEDB8', greens: '#DFF2DC', carrot: '#FFE6CC', fruit: '#FCE1E4', citrus: '#FFF0C4',
  grain: '#F3EAD9', bread: '#F6E4CC', frozen: '#E2F0FA', drink: '#E8E4F7', can: '#EFE8DE',
  sweet: '#F7E1EE', other: '#EFE8DE',
};

/** The icon category for an item. Freezer items with no better match use the frozen icon. */
export function foodCategory(name: string, location?: Location): FoodCategory {
  const text = name.toLowerCase();
  for (const [category, pattern] of RULES) if (pattern.test(text)) return category;
  return location === 'Freezer' ? 'frozen' : 'other';
}
