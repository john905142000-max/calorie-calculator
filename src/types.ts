export type UILevel = 'simple' | 'full';
export type MealMode = 'single' | 'multi';
export type MealUnit = 'serving' | 'g' | 'ml';
export type ActiveTab = 'meals' | 'behavior' | 'history';

export type FoodTagKey =
  | 'grains'
  | 'protein_low'
  | 'protein_mid'
  | 'protein_high'
  | 'dairy'
  | 'vegetables'
  | 'fruits'
  | 'fats'
  | 'protein_powder'
  | 'other';

export interface TagMeta {
  key: FoodTagKey;
  label: string;
  shortLabel: string;
  fg: string;
  bg: string;
  bd: string;
  isSixGroup: boolean;
}

export const FOOD_TAGS: TagMeta[] = [
  { key: 'grains', label: '全穀雜糧', shortLabel: '全穀', fg: '#D97706', bg: '#FEF3C7', bd: '#FCD34D', isSixGroup: true },
  { key: 'protein_low', label: '低脂肉', shortLabel: '低脂肉', fg: '#0D9488', bg: '#CCFBF1', bd: '#5EEAD4', isSixGroup: true },
  { key: 'protein_mid', label: '中脂肉', shortLabel: '中脂肉', fg: '#EA580C', bg: '#FFEDD5', bd: '#FDBA74', isSixGroup: true },
  { key: 'protein_high', label: '高脂肉', shortLabel: '高脂肉', fg: '#E11D48', bg: '#FFE4E6', bd: '#FDA4AF', isSixGroup: true },
  { key: 'dairy', label: '乳製品', shortLabel: '乳品', fg: '#0284C7', bg: '#E0F2FE', bd: '#7DD3FC', isSixGroup: true },
  { key: 'vegetables', label: '蔬菜', shortLabel: '蔬菜', fg: '#059669', bg: '#D1FAE5', bd: '#6EE7B7', isSixGroup: true },
  { key: 'fruits', label: '水果', shortLabel: '水果', fg: '#DB2777', bg: '#FCE7F3', bd: '#F9A8D4', isSixGroup: true },
  { key: 'fats', label: '油脂', shortLabel: '油脂', fg: '#CA8A04', bg: '#FEF9C3', bd: '#FDE047', isSixGroup: true },
  { key: 'protein_powder', label: '高蛋白粉', shortLabel: '蛋白粉', fg: '#7C3AED', bg: '#EDE9FE', bd: '#C4B5FD', isSixGroup: false },
  { key: 'other', label: '其他', shortLabel: '其他', fg: '#475569', bg: '#F1F5F9', bd: '#CBD5E1', isSixGroup: false },
];

export interface DailyGoals {
  grains: number;
  protein: number;
  dairy: number;
  vegetables: number;
  fruits: number;
  fats: number;
}

export interface DailyGoalPreset {
  id: string;
  label: string;
  kcal: number;
  goals: DailyGoals;
}

export const DEFAULT_DAILY_GOALS: DailyGoals = {
  grains: 8,
  protein: 5,
  dairy: 1.5,
  vegetables: 3,
  fruits: 2,
  fats: 4,
};

export const DAILY_GOAL_PRESETS: DailyGoalPreset[] = [
  {
    id: '1200',
    label: '1200 kcal 輕盈減脂',
    kcal: 1200,
    goals: { grains: 6, protein: 4, dairy: 1, vegetables: 3, fruits: 2, fats: 4 },
  },
  {
    id: '1500',
    label: '1500 kcal 標準減脂',
    kcal: 1500,
    goals: { grains: 8, protein: 5, dairy: 1.5, vegetables: 3, fruits: 2, fats: 4 },
  },
  {
    id: '1800',
    label: '1800 kcal 均衡維持',
    kcal: 1800,
    goals: { grains: 10, protein: 6, dairy: 1.5, vegetables: 4, fruits: 2, fats: 5 },
  },
  {
    id: '2000',
    label: '2000 kcal 增肌／高活動',
    kcal: 2000,
    goals: { grains: 12, protein: 7, dairy: 1.5, vegetables: 4, fruits: 3, fats: 6 },
  },
];

export const TAG_META_MAP: Record<FoodTagKey, TagMeta> = FOOD_TAGS.reduce(
  (acc, t) => ({ ...acc, [t.key]: t }),
  {} as Record<FoodTagKey, TagMeta>
);

export const MEAL_SLOTS = [
  '第一餐',
  '第二餐',
  '第三餐',
  '第四餐',
  '第五餐',
  '第六餐',
  '第七餐',
  '第八餐',
  '第九餐',
  '第十餐',
] as const;

export type MealSlot = (typeof MEAL_SLOTS)[number];

export type FoodSourceType = 'vip' | 'dining' | 'nutrition' | 'manual';

export interface MealPhoto {
  id: string;
  dataUrl: string;
  brightness: number; // 100 = normal
  contrast: number; // 100 = normal
}

export interface FoodItemEntry {
  id: string;
  name: string;
  unit: MealUnit;
  amount: number; // when unit === 'g' or 'ml', raw weight/volume; when 'serving', primary serving
  tags: FoodTagKey[];
  tagPortions: Partial<Record<FoodTagKey, number>>; // per-tag portions
  source: FoodSourceType;
  sourceDetail?: string;
  vipItemId?: string;
  diningItemId?: string;
  unconverted?: boolean; // true if g/ml entered without refWeight
  refWeight?: number; // grams or ml per 1 dietitian portion
  refWeightUnit?: 'g' | 'ml';
  rangeHint?: string; // e.g., when VIP table specifies "30-50"
  manualOverride?: boolean; // true if user manually adjusted stepper after gram conversion
  photoIndex?: number; // 0-based index into MealRecord.photos (defaults to 0)
}

export interface GeneratedCard {
  id: string;
  label: string;
  dataUrl: string;
  filename: string;
}

export interface MealRecord {
  id: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  slot: MealSlot;
  photos: MealPhoto[];
  items: FoodItemEntry[];
  note: string;
  createdAt: number;
  updatedAt: number;
  isDemo?: boolean;
}

export interface FavoriteMeal {
  id: string;
  title: string;
  items: FoodItemEntry[];
  note: string;
  createdAt: number;
}

export interface HighProteinCup {
  id: string;
  grams: number;
}

export interface ExerciseEntry {
  id: string;
  name: string;
  minutes: number;
}

export interface BehaviorRecord {
  id: string; // same as date YYYY-MM-DD
  date: string;
  waterMl: number;
  hasHighProtein: boolean;
  highProteinCups: HighProteinCup[];
  hasExercise: boolean;
  exercises: ExerciseEntry[];
  steps: number | null;
  sleepDuration: '<6hr' | '6-7hr' | '7-8hr' | '8hr+' | '';
  sleepQuality: '很好' | '不錯' | '還好' | '不太好' | '很差' | '';
  bedtime: string;
  sleepNote: string;
  bowelCount: '沒有' | '1次' | '2次' | '3次以上' | '';
  bowelNote: string;
  hasJunkFood: boolean | null;
  supplements: string[];
  specialStatuses: string[];
  specialOtherText: string;
  reflection: string;
  updatedAt: number;
}

export interface CycleTrackingConfig {
  enabled: boolean;
  lastPeriodStart: string; // YYYY-MM-DD
  cycleLength: number; // default 28
  periodLength: number; // default 5
  historyStarts: string[]; // recent period start dates
}

/* ── Food Exchange DB Types ── */
export interface VipFoodItem {
  id: string;
  food_group: string;
  sub_group: string;
  per_portion_macros: {
    protein_g: number;
    fat_g: number;
    carb_g: number;
    kcal: number;
  } | null;
  name: string;
  household_measure: string;
  weight_g: number | string | null;
  unit: string;
  note: string;
}

export interface VipPage {
  page: number;
  title: string;
  food_group: string;
  summary: string;
  notes: string[];
  sections: unknown[];
}

export interface DiningStore {
  store_id: string;
  store: string;
  source_file: string;
  page_count: number;
  categories: string[];
  item_count: number;
}

export interface DiningFoodItem {
  id: string;
  source_file: string;
  page: number;
  store_id: string;
  store: string;
  category: string;
  item_no: string;
  name: string;
  kcal: number;
  macros: {
    carbs_g: number;
    protein_g: number;
    fat_g: number;
  };
  portions: {
    grains: number;
    protein: number;
    protein_fat_level: '低脂' | '中脂' | '高脂' | null;
    dairy: number;
    vegetables: number;
    fruits: number;
    fats: number;
  };
}

export interface FoodExchangeDB {
  metadata: {
    source_name: string;
    total_pdfs: number;
    total_pages: number;
    vip_pages_count: number;
    vip_items_count: number;
    dining_stores_count: number;
    dining_items_count: number;
  };
  vip_exchange_table: {
    pages: VipPage[];
    items: VipFoodItem[];
  };
  dining_out_guides: {
    stores: DiningStore[];
    items: DiningFoodItem[];
  };
}
