import rawDb from './food_exchange_db.json';
import type { DiningFoodItem, DiningStore, FoodExchangeDB, VipFoodItem, VipPage } from '../types';

export const foodDB = rawDb as unknown as FoodExchangeDB;

export const vipItems: VipFoodItem[] = foodDB.vip_exchange_table.items;
export const vipPages: VipPage[] = foodDB.vip_exchange_table.pages;
export const diningStores: DiningStore[] = foodDB.dining_out_guides.stores;
export const diningItems: DiningFoodItem[] = foodDB.dining_out_guides.items;

export const TOTAL_DB_ITEMS = vipItems.length + diningItems.length; // 342 + 352 = 694

export interface SearchSuggestionsResult {
  dining: DiningFoodItem[];
  vip: VipFoodItem[];
}

/** Fuzzy search across all 694 items (dining-out guides + VIP exchange table) */
export function searchFoodDatabase(query: string, limitPerGroup = 8): SearchSuggestionsResult {
  const q = query.trim().toLowerCase();
  if (!q) return { dining: [], vip: [] };

  const dining = diningItems
    .filter(
      (item) =>
        (item.name ?? '').toLowerCase().includes(q) ||
        (item.store ?? '').toLowerCase().includes(q) ||
        (item.category ?? '').toLowerCase().includes(q)
    )
    .slice(0, limitPerGroup);

  const vip = vipItems
    .filter(
      (item) =>
        item.food_group !== '概念說明' &&
        ((item.name ?? '').toLowerCase().includes(q) ||
          (item.sub_group ?? '').toLowerCase().includes(q) ||
          (item.food_group ?? '').toLowerCase().includes(q))
    )
    .slice(0, limitPerGroup);

  return { dining, vip };
}

/** Find exact or best VIP item by name for g/ml weight conversion */
export function findVipByName(name: string): VipFoodItem | undefined {
  const q = (name ?? '').trim().toLowerCase();
  if (!q) return undefined;
  return (
    vipItems.find((i) => i.food_group !== '概念說明' && (i.name ?? '').toLowerCase() === q) ??
    vipItems.find((i) => i.food_group !== '概念說明' && (i.name ?? '').toLowerCase().includes(q))
  );
}
