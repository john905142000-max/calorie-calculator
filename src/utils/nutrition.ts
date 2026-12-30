import type { FoodItemEntry, FoodTagKey } from '../types';

export interface NutrientSummary {
  kcal: number;
  carbsG: number;
  proteinG: number;
  fatG: number;
}

/**
 * Standard Taiwan HPA food-exchange macro & calorie table per 1 portion.
 */
const EXCHANGE_MACROS: Record<FoodTagKey, NutrientSummary> = {
  grains: { carbsG: 15, proteinG: 2, fatG: 0, kcal: 70 },
  protein_low: { carbsG: 0, proteinG: 7, fatG: 3, kcal: 55 },
  protein_mid: { carbsG: 0, proteinG: 7, fatG: 5, kcal: 75 },
  protein_high: { carbsG: 0, proteinG: 7, fatG: 10, kcal: 120 },
  dairy: { carbsG: 12, proteinG: 8, fatG: 8, kcal: 150 },
  vegetables: { carbsG: 5, proteinG: 1, fatG: 0, kcal: 25 },
  fruits: { carbsG: 15, proteinG: 0, fatG: 0, kcal: 60 },
  fats: { carbsG: 0, proteinG: 0, fatG: 5, kcal: 45 },
  protein_powder: { carbsG: 0, proteinG: 20, fatG: 0, kcal: 100 },
  other: { carbsG: 0, proteinG: 0, fatG: 0, kcal: 0 },
};

export function computeNutrientsForItems(items: FoodItemEntry[]): NutrientSummary {
  let kcal = 0;
  let carbsG = 0;
  let proteinG = 0;
  let fatG = 0;

  for (const item of items) {
    if (item.unconverted) continue;
    for (const tag of item.tags) {
      const portions = item.tagPortions[tag] ?? 0;
      if (portions <= 0) continue;
      const m = EXCHANGE_MACROS[tag];
      kcal += m.kcal * portions;
      carbsG += m.carbsG * portions;
      proteinG += m.proteinG * portions;
      fatG += m.fatG * portions;
    }
  }

  return {
    kcal: Math.round(kcal),
    carbsG: Math.round(carbsG * 10) / 10,
    proteinG: Math.round(proteinG * 10) / 10,
    fatG: Math.round(fatG * 10) / 10,
  };
}

/**
 * Filter food items assigned to a specific 0-based photoIndex (undefined defaults to 0).
 */
export function getItemsForPhoto(items: FoodItemEntry[], photoIndex: number, totalPhotos: number): FoodItemEntry[] {
  if (totalPhotos <= 1) return items;
  return items.filter((it) => {
    const idx = typeof it.photoIndex === 'number' ? it.photoIndex : 0;
    const clamped = Math.max(0, Math.min(totalPhotos - 1, idx));
    return clamped === photoIndex;
  });
}
