import {
  Apple, Beef, Carrot, Citrus, Cookie, Croissant, CupSoda, Drumstick, Egg, Fish, Leaf, Milk,
  ShoppingBasket, Snowflake, Soup, Wheat, type LucideIcon, type LucideProps,
} from 'lucide-react';
import { FOOD_COLORS, foodCategory, type FoodCategory } from '@/lib/food-icons';
import type { Location } from '@/lib/pantry';

/** lucide has no cheese, so this is a wedge drawn in the same style. */
function Cheese({ size = 24, strokeWidth = 2, ...props }: LucideProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth}
      strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M3 18V12L15 5l6 7v6z" />
      <path d="M3 12h18" />
      <circle cx="9" cy="15" r="1" />
      <circle cx="15.5" cy="15.5" r="1" />
    </svg>
  );
}

const ICONS: Record<FoodCategory, LucideIcon | typeof Cheese> = {
  egg: Egg, poultry: Drumstick, meat: Beef, fish: Fish, milk: Milk, cheese: Cheese, greens: Leaf,
  carrot: Carrot, fruit: Apple, citrus: Citrus, grain: Wheat, bread: Croissant, frozen: Snowflake,
  drink: CupSoda, can: Soup, sweet: Cookie, other: ShoppingBasket,
};

type Props = { name: string; location?: Location; size?: 'md' | 'lg' };

/** The food's icon in a pastel blob, picked from its name. */
export function FoodIcon({ name, location, size = 'md' }: Props) {
  const category = foodCategory(name, location);
  const Icon = ICONS[category];
  return (
    <span className={`food-blob ${size}`} style={{ background: FOOD_COLORS[category] }} aria-hidden="true">
      <Icon size={size === 'lg' ? 30 : 23} strokeWidth={1.8} />
    </span>
  );
}
