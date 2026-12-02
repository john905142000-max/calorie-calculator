import type {
  BehaviorRecord,
  CycleTrackingConfig,
  DiningFoodItem,
  FoodItemEntry,
  FoodTagKey,
  MealRecord,
  VipFoodItem,
} from '../types';

/**
 * Reference site Ia(n) rounding rule:
 * 1. If n <= 0 or non-finite, return 0.
 * 2. Round to 1 decimal place: s = Math.round(n * 10) / 10.
 * 3. Round to nearest 0.25 step: Math.round(s * 4) / 4 (effective threshold ~0.15).
 */
export function roundPortionIa(n: number): number {
  if (!Number.isFinite(n) || n <= 0) return 0;
  const s = Math.round(n * 10) / 10;
  return Math.round(s * 4) / 4;
}

/** Format portion number cleanly without trailing unnecessary zeros */
export function formatPortion(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return '0';
  const rounded = Math.round(n * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

/** Map VIP food_group + sub_group to FoodTagKey */
export function mapVipToTag(item: VipFoodItem): FoodTagKey {
  switch (item.food_group) {
    case '全穀雜糧類':
      return 'grains';
    case '乳品類':
      return 'dairy';
    case '蔬菜類':
      return 'vegetables';
    case '水果類':
      return 'fruits';
    case '油脂與堅果種子類':
      return 'fats';
    case '豆魚蛋肉類': {
      const sg = item.sub_group || '';
      if (sg.includes('高脂')) return 'protein_high';
      if (sg.includes('中脂')) return 'protein_mid';
      return 'protein_low';
    }
    default:
      return 'other';
  }
}

/** Map DiningFoodItem portions to FoodTagKey[] and tagPortions */
export function mapDiningToTags(item: DiningFoodItem): {
  tags: FoodTagKey[];
  tagPortions: Partial<Record<FoodTagKey, number>>;
} {
  const tags: FoodTagKey[] = [];
  const tagPortions: Partial<Record<FoodTagKey, number>> = {};

  if (item.portions.grains > 0) {
    tags.push('grains');
    tagPortions.grains = item.portions.grains;
  }
  if (item.portions.protein > 0) {
    const pTag: FoodTagKey =
      item.portions.protein_fat_level === '高脂'
        ? 'protein_high'
        : item.portions.protein_fat_level === '中脂'
          ? 'protein_mid'
          : 'protein_low';
    tags.push(pTag);
    tagPortions[pTag] = item.portions.protein;
  }
  if (item.portions.dairy > 0) {
    tags.push('dairy');
    tagPortions.dairy = item.portions.dairy;
  }
  if (item.portions.vegetables > 0) {
    tags.push('vegetables');
    tagPortions.vegetables = item.portions.vegetables;
  }
  if (item.portions.fruits > 0) {
    tags.push('fruits');
    tagPortions.fruits = item.portions.fruits;
  }
  if (item.portions.fats > 0) {
    tags.push('fats');
    tagPortions.fats = item.portions.fats;
  }

  if (tags.length === 0) {
    tags.push('other');
    tagPortions.other = 1;
  }

  return { tags, tagPortions };
}

export type NutritionCalcCategory =
  | 'grains'
  | 'protein'
  | 'dairy'
  | 'vegetables'
  | 'fruits'
  | 'fats'
  | 'mixed_balanced'
  | 'mixed_meat';

export interface NutritionCalcInput {
  category: NutritionCalcCategory;
  carbsG: number;
  proteinG: number;
  fatG: number;
  per100gProteinG?: number;
}

/**
 * Calculate six-food-group portions from nutrition facts label
 * following docs/reference-analysis.md Section 4 rules.
 */
export function calculateFromNutrition(input: NutritionCalcInput): {
  tags: FoodTagKey[];
  tagPortions: Partial<Record<FoodTagKey, number>>;
} {
  const carbs = Math.max(0, input.carbsG || 0);
  const proteinG = Math.max(0, input.proteinG || 0);
  const fatG = Math.max(0, input.fatG || 0);

  const raw: Partial<Record<FoodTagKey, number>> = {};

  switch (input.category) {
    case 'grains': {
      const g = carbs / 15;
      if (g > 0) raw.grains = g;
      const excessFat = Math.max(0, fatG - g * 0.5);
      const f = excessFat / 5;
      if (f >= 0.25) raw.fats = f;
      break;
    }
    case 'protein': {
      const p = proteinG / 7;
      if (p > 0) {
        const fatPerPortion = fatG / p;
        const pTag: FoodTagKey =
          fatPerPortion <= 3 ? 'protein_low' : fatPerPortion <= 5 ? 'protein_mid' : 'protein_high';
        raw[pTag] = p;
      }
      break;
    }
    case 'dairy': {
      if (input.per100gProteinG !== undefined && input.per100gProteinG < 2.5) {
        // Low-protein dairy treated as mixed
        return calculateFromNutrition({ ...input, category: 'mixed_balanced' });
      }
      const d = proteinG / 8;
      if (d > 0) raw.dairy = d;
      break;
    }
    case 'vegetables': {
      const v = carbs > 0 ? carbs / 5 : 0.5;
      raw.vegetables = v;
      break;
    }
    case 'fruits': {
      const fr = carbs / 15;
      if (fr > 0) raw.fruits = fr;
      break;
    }
    case 'fats': {
      const f = fatG / 5;
      if (f > 0) raw.fats = f;
      break;
    }
    case 'mixed_balanced': {
      const g = carbs / 15;
      const remP = Math.max(0, proteinG - g * 2);
      const p = remP / 7;
      const remF = Math.max(0, fatG - g * 0.5 - p * 5);
      const f = remF / 5;

      const hasAnyGeQuarter = g >= 0.25 || p >= 0.25 || f >= 0.25;
      if (hasAnyGeQuarter) {
        if (g > 0 && (g >= 0.25 || remP > 0 || remF > 0)) raw.grains = g;
        if (p >= 0.25) raw.protein_mid = p;
        if (f >= 0.25) raw.fats = f;
      } else {
        const maxVal = Math.max(g, p, f);
        if (maxVal === g && g > 0) raw.grains = g;
        else if (maxVal === p && p > 0) raw.protein_mid = p;
        else if (f > 0) raw.fats = f;
      }
      break;
    }
    case 'mixed_meat': {
      const g = carbs / 15;
      const remP = Math.max(0, proteinG - g * 2);
      const p = remP / 7;
      const fatAfterGrain = Math.max(0, fatG - g * 0.5);
      const fatPerP = p > 0 ? fatAfterGrain / p : 0;
      const pTag: FoodTagKey =
        fatPerP <= 3 ? 'protein_low' : fatPerP <= 5 ? 'protein_mid' : 'protein_high';
      const allowedFatPerP = fatPerP <= 3 ? 3 : fatPerP <= 5 ? 5 : 10;
      const remF = Math.max(0, fatAfterGrain - p * allowedFatPerP);
      const f = remF / 5;

      const hasAnyGeQuarter = g >= 0.25 || p >= 0.25 || f >= 0.25;
      if (hasAnyGeQuarter) {
        if (g >= 0.25) raw.grains = g;
        if (p >= 0.25) raw[pTag] = p;
        if (f >= 0.25) raw.fats = f;
      } else {
        const maxVal = Math.max(g, p, f);
        if (maxVal === p && p > 0) raw[pTag] = p;
        else if (maxVal === g && g > 0) raw.grains = g;
        else if (f > 0) raw.fats = f;
      }
      break;
    }
  }

  const tags: FoodTagKey[] = [];
  const tagPortions: Partial<Record<FoodTagKey, number>> = {};

  (Object.keys(raw) as FoodTagKey[]).forEach((k) => {
    const rounded = roundPortionIa(raw[k] ?? 0);
    if (rounded > 0) {
      tags.push(k);
      tagPortions[k] = rounded;
    }
  });

  if (tags.length === 0) {
    tags.push('other');
    tagPortions.other = 1;
  }

  return { tags, tagPortions };
}

export interface DailyFoodTotals {
  grains: number;
  protein_low: number;
  protein_mid: number;
  protein_high: number;
  proteinTotal: number;
  dairy: number;
  vegetables: number;
  fruits: number;
  fats: number;
  protein_powder: number;
  otherItems: string[];
  unconvertedItems: string[];
}

/** Aggregate six-food-group totals from a list of MealRecords */
export function aggregateMealTotals(meals: MealRecord[]): DailyFoodTotals {
  const totals: DailyFoodTotals = {
    grains: 0,
    protein_low: 0,
    protein_mid: 0,
    protein_high: 0,
    proteinTotal: 0,
    dairy: 0,
    vegetables: 0,
    fruits: 0,
    fats: 0,
    protein_powder: 0,
    otherItems: [],
    unconvertedItems: [],
  };

  for (const meal of meals) {
    for (const item of meal.items) {
      if (item.unconverted) {
        totals.unconvertedItems.push(`${item.name || '未命名'} (${item.amount}${item.unit})`);
        continue;
      }
      if (item.tags.includes('other') && item.tags.length === 1) {
        totals.otherItems.push(item.name || '其他');
      }
      for (const tag of item.tags) {
        const val = item.tagPortions[tag] ?? 0;
        if (tag === 'other') {
          if (item.tags.length > 1) totals.otherItems.push(item.name || '其他');
          continue;
        }
        if (tag === 'grains') totals.grains += val;
        else if (tag === 'protein_low') totals.protein_low += val;
        else if (tag === 'protein_mid') totals.protein_mid += val;
        else if (tag === 'protein_high') totals.protein_high += val;
        else if (tag === 'dairy') totals.dairy += val;
        else if (tag === 'vegetables') totals.vegetables += val;
        else if (tag === 'fruits') totals.fruits += val;
        else if (tag === 'fats') totals.fats += val;
        else if (tag === 'protein_powder') totals.protein_powder += val;
      }
    }
  }

  totals.grains = Math.round(totals.grains * 100) / 100;
  totals.protein_low = Math.round(totals.protein_low * 100) / 100;
  totals.protein_mid = Math.round(totals.protein_mid * 100) / 100;
  totals.protein_high = Math.round(totals.protein_high * 100) / 100;
  totals.proteinTotal =
    Math.round((totals.protein_low + totals.protein_mid + totals.protein_high) * 100) / 100;
  totals.dairy = Math.round(totals.dairy * 100) / 100;
  totals.vegetables = Math.round(totals.vegetables * 100) / 100;
  totals.fruits = Math.round(totals.fruits * 100) / 100;
  totals.fats = Math.round(totals.fats * 100) / 100;
  totals.protein_powder = Math.round(totals.protein_powder * 100) / 100;

  return totals;
}

/** Date helpers */
export function getTodayStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getNowTimeStr(): string {
  const now = new Date();
  const h = String(now.getHours()).padStart(2, '0');
  const m = String(now.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

export function shiftDateStr(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

const WEEKDAYS_ZH = ['日', '一', '二', '三', '四', '五', '六'];

export function formatDateDisplay(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const wd = WEEKDAYS_ZH[dt.getDay()];
  return `${y}/${String(m).padStart(2, '0')}/${String(d).padStart(2, '0')} (${wd})`;
}

export function formatShortDate(dateStr: string): string {
  const [, m, d] = dateStr.split('-').map(Number);
  const [y, mm, dd] = dateStr.split('-').map(Number);
  const dt = new Date(y, mm - 1, dd);
  const wd = WEEKDAYS_ZH[dt.getDay()];
  return `${String(m).padStart(2, '0')}/${String(d).padStart(2, '0')} (${wd})`;
}

/** Return Monday..Sunday range containing anchorDateStr */
export function getWeekRange(anchorDateStr: string): { start: string; end: string; days: string[] } {
  const [y, m, d] = anchorDateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const dayOfWeek = dt.getDay(); // 0=Sun..6=Sat
  const diffToMon = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const start = shiftDateStr(anchorDateStr, diffToMon);
  const days = Array.from({ length: 7 }, (_, i) => shiftDateStr(start, i));
  return { start, end: days[6], days };
}

/** Compute cycle phase badge when cycle tracking is enabled */
export function getCyclePhaseLabel(
  targetDate: string,
  config: CycleTrackingConfig,
  behavior?: BehaviorRecord
): string | null {
  if (!config.enabled) return null;
  if (!config.lastPeriodStart) {
    if (behavior?.specialStatuses.includes('生理期')) {
      return '生理期（紀錄中）';
    }
    return null;
  }

  const [sy, sm, sd] = config.lastPeriodStart.split('-').map(Number);
  const [ty, tm, td] = targetDate.split('-').map(Number);
  const startMs = new Date(sy, sm - 1, sd).getTime();
  const targetMs = new Date(ty, tm - 1, td).getTime();
  const diffDays = Math.floor((targetMs - startMs) / 86400000);
  if (diffDays < 0) return null;

  const cycleLen = config.cycleLength || 28;
  const periodLen = config.periodLength || 5;
  const cycleDay = (diffDays % cycleLen) + 1;

  if (behavior?.specialStatuses.includes('生理期') || cycleDay <= periodLen) {
    return `經期第 ${cycleDay} 天`;
  }
  const ovulationDay = Math.max(periodLen + 2, cycleLen - 14);
  if (cycleDay < ovulationDay - 1) return `濾泡期 (第 ${cycleDay} 天)`;
  if (cycleDay <= ovulationDay + 1) return `排卵期 (第 ${cycleDay} 天)`;
  return `黃體期 (第 ${cycleDay} 天)`;
}

export const DEFAULT_GROUP_WEIGHTS: Partial<Record<FoodTagKey, { weight: number; unit: 'g' | 'ml' }>> = {
  grains: { weight: 50, unit: 'g' },
  protein_low: { weight: 35, unit: 'g' },
  protein_mid: { weight: 35, unit: 'g' },
  protein_high: { weight: 35, unit: 'g' },
  dairy: { weight: 240, unit: 'ml' },
  vegetables: { weight: 100, unit: 'g' },
  fruits: { weight: 100, unit: 'g' },
  fats: { weight: 5, unit: 'g' },
  protein_powder: { weight: 25, unit: 'g' },
};

export function getDefaultRefWeightForTag(tag?: FoodTagKey): { weight: number; unit: 'g' | 'ml' } {
  if (!tag) return { weight: 50, unit: 'g' };
  return DEFAULT_GROUP_WEIGHTS[tag] ?? { weight: 50, unit: 'g' };
}

/**
 * Parse VIP weight_g which may be a number (e.g. 30), a string range (e.g. "30-50"), or null.
 */
export function parseVipWeight(weightG: number | string | null | undefined): {
  refWeight: number | null;
  rangeHint?: string;
} {
  if (typeof weightG === 'number' && Number.isFinite(weightG) && weightG > 0) {
    return { refWeight: weightG };
  }
  if (typeof weightG === 'string') {
    const trimmed = weightG.trim();
    const rangeMatch = trimmed.match(/^(\d+(?:\.\d+)?)\s*[-–~]\s*(\d+(?:\.\d+)?)$/);
    if (rangeMatch) {
      const low = Number(rangeMatch[1]);
      const high = Number(rangeMatch[2]);
      if (Number.isFinite(low) && Number.isFinite(high) && high > 0) {
        const mid = Math.round(((low + high) / 2) * 10) / 10;
        return {
          refWeight: mid,
          rangeHint: `原表標示 ${low}–${high}g/份，已採中位 ${mid}g 計算`,
        };
      }
    }
    const num = Number(trimmed);
    if (Number.isFinite(num) && num > 0) {
      return { refWeight: num };
    }
  }
  return { refWeight: null };
}

export function computeGramConversion(
  grams: number,
  refWeight: number
): { raw: number; rounded: number; formulaText: string } | null {
  if (!Number.isFinite(grams) || grams < 0 || !Number.isFinite(refWeight) || refWeight <= 0) {
    return null;
  }
  const raw = grams / refWeight;
  const rounded = roundPortionIa(raw);
  const rawStr = (Math.round(raw * 100) / 100).toFixed(2);
  const roundedStr = rounded.toFixed(2);
  const formulaText =
    rawStr === roundedStr
      ? `${grams} ÷ ${refWeight} = ${roundedStr} 份`
      : `${grams} ÷ ${refWeight} = ${rawStr} → ${roundedStr} 份`;
  return { raw, rounded, formulaText };
}

export interface GoalGapResult {
  status: 'under' | 'met' | 'over';
  label: string;
  diff: number;
  pct: number;
}

export function getGoalGapStatus(intake: number, target: number): GoalGapResult {
  const safeTarget = Math.max(0, target || 0);
  const safeIntake = Math.max(0, intake || 0);
  if (safeTarget === 0) {
    return {
      status: safeIntake > 0 ? 'over' : 'met',
      label: safeIntake > 0 ? `超出 ${formatPortion(safeIntake)} 份` : '未設目標',
      diff: safeIntake,
      pct: safeIntake > 0 ? 100 : 0,
    };
  }
  const diff = Math.round((safeIntake - safeTarget) * 100) / 100;
  const pct = Math.min(100, Math.round((safeIntake / safeTarget) * 100));
  if (Math.abs(diff) < 0.01) {
    return { status: 'met', label: '已達標', diff: 0, pct: 100 };
  }
  if (diff < 0) {
    return {
      status: 'under',
      label: `還差 ${formatPortion(Math.abs(diff))} 份`,
      diff,
      pct,
    };
  }
  return {
    status: 'over',
    label: `超出 ${formatPortion(diff)} 份`,
    diff,
    pct: 100,
  };
}

export function createEmptyFoodItem(unit: 'serving' | 'g' | 'ml' = 'serving'): FoodItemEntry {
  return {
    id: crypto.randomUUID ? crypto.randomUUID() : `food-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: '',
    unit,
    amount: unit === 'serving' ? 1 : 100,
    tags: [],
    tagPortions: {},
    source: 'manual',
  };
}
