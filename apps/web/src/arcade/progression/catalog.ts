/**
 * Skeeter's Garage cosmetic catalog (approved in the arcade design package).
 * Cosmetics are visual only: they never change rewards, physics or collision boxes.
 */

export const PAINT_IDS = ['pink', 'swamp', 'ocean', 'sunset', 'midnight', 'gold'] as const;
export const SKIN_IDS = ['classic', 'purple', 'golden'] as const;
export const HEAD_IDS = ['cap', 'cowboy'] as const;
export const EYES_IDS = ['sig', 'shades'] as const;
export const OUTFIT_IDS = ['detective'] as const;

export type PaintId = (typeof PAINT_IDS)[number];
export type SkinId = (typeof SKIN_IDS)[number];
export type HeadId = (typeof HEAD_IDS)[number];
export type EyesId = (typeof EYES_IDS)[number];
export type OutfitId = (typeof OUTFIT_IDS)[number];
export type CosmeticId = PaintId | SkinId | HeadId | EyesId | OutfitId;

export type Slot = 'paint' | 'skin' | 'head' | 'eyes' | 'outfit';
/** Slots that may be empty. Paint and skin always hold a selection. */
export const REMOVABLE_SLOTS = ['head', 'eyes', 'outfit'] as const;
export type RemovableSlot = (typeof REMOVABLE_SLOTS)[number];

/** What a player is wearing / driving. Also used for garage previews. */
export type Look = {
  paint: PaintId;
  skin: SkinId;
  head: HeadId | 'none';
  eyes: EyesId | 'none';
  outfit: OutfitId | 'none';
};

export type GarageTab = 'ride' | 'skeeter';

export type CosmeticItem = {
  id: CosmeticId;
  tab: GarageTab;
  slot: Slot;
  name: string;
  /** Price in W Credits; 0 = free and owned from the start. */
  price: number;
  desc: string;
};

export const CATALOG: readonly CosmeticItem[] = [
  { id: 'pink', tab: 'ride', slot: 'paint', name: 'Vice Pink', price: 0, desc: 'The original. Smells like sunscreen and bad decisions.' },
  { id: 'swamp', tab: 'ride', slot: 'paint', name: 'Swamp Green', price: 250, desc: 'Blends in with the mangroves. The crocs approve.' },
  { id: 'ocean', tab: 'ride', slot: 'paint', name: 'Ocean Blue', price: 450, desc: 'Seven Mile Bridge blue, top down, salt in the air.' },
  { id: 'sunset', tab: 'ride', slot: 'paint', name: 'Sunset Orange', price: 650, desc: 'Matches every sky after 7 pm.' },
  { id: 'midnight', tab: 'ride', slot: 'paint', name: 'Midnight Purple', price: 1000, desc: 'For drives that start after the neon turns on.' },
  { id: 'gold', tab: 'ride', slot: 'paint', name: 'Golden Cruiser', price: 3000, desc: 'Pure flex. Every valet in Miami will remember you.' },
  { id: 'classic', tab: 'skeeter', slot: 'skin', name: 'Classic Skeeter', price: 0, desc: 'The Skeeter everyone knows. Olive, cool, mildly judgmental.' },
  { id: 'purple', tab: 'skeeter', slot: 'skin', name: 'Purple Skeeter', price: 1200, desc: 'Rare swamp variant. Scientists are baffled.' },
  { id: 'golden', tab: 'skeeter', slot: 'skin', name: 'Golden Skeeter', price: 3500, desc: 'Solid gold scales. Do not leave him in the sun.' },
  { id: 'cap', tab: 'skeeter', slot: 'head', name: 'Baseball Cap', price: 450, desc: 'Teal cap, forward brim, zero regrets.' },
  { id: 'cowboy', tab: 'skeeter', slot: 'head', name: 'Cowboy Hat', price: 750, desc: 'Yeehaw, but make it Key West.' },
  { id: 'sig', tab: 'skeeter', slot: 'eyes', name: 'Signature Shades', price: 0, desc: 'Skeeter’s own black shades. Never off. Well, rarely.' },
  { id: 'shades', tab: 'skeeter', slot: 'eyes', name: 'Neon Sunglasses', price: 300, desc: 'Pink and teal lenses. Sees the vibe before you do.' },
  { id: 'detective', tab: 'skeeter', slot: 'outfit', name: 'Detective Set', price: 1800, desc: 'Trench coat and magnifier. The case of the missing flamingo.' },
];

const BY_ID = new Map<string, CosmeticItem>(CATALOG.map((i) => [i.id, i]));

export function itemOf(id: string): CosmeticItem | undefined {
  return BY_ID.get(id);
}

export function isCosmeticId(id: unknown): id is CosmeticId {
  return typeof id === 'string' && BY_ID.has(id);
}

export const SLOT_NAME: Record<Slot, string> = { paint: 'Paint', skin: 'Skin', head: 'Headwear', eyes: 'Eyewear', outfit: 'Outfit' };

/** Free items every player owns from the start. */
export const FREE_ITEM_IDS: readonly CosmeticId[] = CATALOG.filter((i) => i.price === 0).map((i) => i.id);
/** Purchasable items (the "x/11" count). */
export const PAID_ITEMS: readonly CosmeticItem[] = CATALOG.filter((i) => i.price > 0);
export const PAID_TOTAL_PRICE = PAID_ITEMS.reduce((sum, i) => sum + i.price, 0);

export const DEFAULT_LOOK: Look = { paint: 'pink', skin: 'classic', head: 'none', eyes: 'sig', outfit: 'none' };

export function isRemovableSlot(slot: Slot): slot is RemovableSlot {
  return (REMOVABLE_SLOTS as readonly string[]).includes(slot);
}

/** A look with one slot set to `id` (garage previews and thumbnails). */
export function lookWith(base: Look, item: CosmeticItem): Look {
  return { ...base, [item.slot]: item.id } as Look;
}

export function sameLook(a: Look, b: Look): boolean {
  return a.paint === b.paint && a.skin === b.skin && a.head === b.head && a.eyes === b.eyes && a.outfit === b.outfit;
}

/** "Vice Pink · Classic Skeeter · Signature Shades" */
export function describeLook(look: Look): string {
  const parts = [itemOf(look.paint)?.name, itemOf(look.skin)?.name];
  if (look.head !== 'none') parts.push(itemOf(look.head)?.name);
  parts.push(look.eyes !== 'none' ? itemOf(look.eyes)?.name : 'no eyewear');
  if (look.outfit !== 'none') parts.push(itemOf(look.outfit)?.name);
  return parts.filter(Boolean).join(' · ');
}
