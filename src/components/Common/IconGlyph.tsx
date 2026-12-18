import {
  Box,
  Coffee,
  Cookie,
  Croissant,
  CupSoda,
  Droplet,
  Gift,
  Layers,
  Package,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Tag,
  Utensils,
} from 'lucide-react';

export const ICON_OPTIONS = [
  { key: 'coffee', label: 'Kopi', Icon: Coffee },
  { key: 'cup-soda', label: 'Minuman', Icon: CupSoda },
  { key: 'utensils', label: 'Makanan', Icon: Utensils },
  { key: 'croissant', label: 'Roti', Icon: Croissant },
  { key: 'cookie', label: 'Snack', Icon: Cookie },
  { key: 'droplet', label: 'Air', Icon: Droplet },
  { key: 'shopping-cart', label: 'Retail', Icon: ShoppingCart },
  { key: 'shopping-bag', label: 'Tas/Belanja', Icon: ShoppingBag },
  { key: 'package', label: 'Paket', Icon: Package },
  { key: 'box', label: 'Kardus', Icon: Box },
  { key: 'tag', label: 'Label', Icon: Tag },
  { key: 'layers', label: 'Lainnya', Icon: Layers },
  { key: 'gift', label: 'Promo', Icon: Gift },
  { key: 'sparkles', label: 'Spesial', Icon: Sparkles },
] as const;

const LEGACY_EMOJI_MAP: Record<string, string> = {
  '☕': 'coffee',
  '🧋': 'cup-soda',
  '🍵': 'coffee',
  '🥤': 'cup-soda',
  '🍽️': 'utensils',
  '🍛': 'utensils',
  '🍗': 'utensils',
  '🍜': 'utensils',
  '🥐': 'croissant',
  '🍟': 'cookie',
  '🍞': 'croissant',
  '🍰': 'cookie',
  '🥗': 'utensils',
  '🧃': 'cup-soda',
  '💧': 'droplet',
  '🌾': 'shopping-cart',
  '🧴': 'droplet',
  '🧂': 'package',
  '🧻': 'box',
  '🛍️': 'shopping-bag',
  '🛒': 'shopping-cart',
  '📦': 'package',
  '🏷️': 'tag',
};

export function normalizeIconKey(raw?: string): string {
  if (!raw) return 'package';
  if (LEGACY_EMOJI_MAP[raw]) return LEGACY_EMOJI_MAP[raw];
  const exists = ICON_OPTIONS.some((o) => o.key === raw);
  return exists ? raw : 'package';
}

interface IconGlyphProps {
  iconKey?: string;
  className?: string;
  color?: string;
}

export function IconGlyph({ iconKey, className = 'h-5 w-5', color }: IconGlyphProps) {
  const normalized = normalizeIconKey(iconKey);
  const found = ICON_OPTIONS.find((o) => o.key === normalized);
  const Component = found ? found.Icon : Package;
  return <Component className={className} style={color ? { color } : undefined} />;
}
