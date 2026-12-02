import {
  DEFAULT_DAILY_GOALS,
  type BehaviorRecord,
  type CycleTrackingConfig,
  type DailyGoals,
  type FavoriteMeal,
  type MealMode,
  type MealRecord,
  type MealUnit,
  type UILevel,
} from '../types';

const DB_NAME = 'calorie-system-db';
const DB_VERSION = 1;
const STORE_MEALS = 'meals';
const STORE_BEHAVIORS = 'behaviors';

export const LS_KEYS = {
  UI_LEVEL: 'calorie_system_ui_level',
  MEAL_MODE: 'calorie_system_meal_mode',
  MEAL_UNIT: 'calorie_system_meal_unit',
  FONT_SCALE: 'calorie_system_font_scale',
  FAVORITES: 'calorie_system_meal_favorites',
  EXERCISE_PRESETS: 'calorie_system_exercise_presets',
  SUPPLEMENT_PRESETS: 'calorie_system_supplement_presets',
  PROTEIN_LAST_GRAMS: 'calorie_system_protein_last_grams',
  CYCLE_TRACKING: 'calorie_system_cycle_tracking',
  MEAL_DRAFT: 'calorie-system-meal-draft',
  BEHAVIOR_DRAFT: 'calorie-system-behavior-draft',
  TOUR_DONE: 'calorie-system-tour-done',
  DAILY_GOALS: 'calorie_system_daily_goals',
} as const;

export const DEFAULT_EXERCISE_PRESETS = ['快走', '慢跑', '重量訓練', '瑜珈／伸展', '騎腳踏車', '游泳'];
export const DEFAULT_SUPPLEMENT_PRESETS = ['魚油', '維生素 D', '鈣', '益生菌', '綜合維他命', 'B 群'];

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB not supported'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_MEALS)) {
        const mealStore = db.createObjectStore(STORE_MEALS, { keyPath: 'id' });
        mealStore.createIndex('by-date', 'date', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_BEHAVIORS)) {
        db.createObjectStore(STORE_BEHAVIORS, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function getAllMeals(): Promise<MealRecord[]> {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_MEALS, 'readonly');
      const store = tx.objectStore(STORE_MEALS);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as MealRecord[]) || []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function saveMeal(meal: MealRecord): Promise<void> {
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_MEALS, 'readwrite');
    tx.objectStore(STORE_MEALS).put(meal);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteMealById(id: string): Promise<void> {
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_MEALS, 'readwrite');
    tx.objectStore(STORE_MEALS).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getAllBehaviors(): Promise<BehaviorRecord[]> {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_BEHAVIORS, 'readonly');
      const req = tx.objectStore(STORE_BEHAVIORS).getAll();
      req.onsuccess = () => resolve((req.result as BehaviorRecord[]) || []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function saveBehavior(record: BehaviorRecord): Promise<void> {
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_BEHAVIORS, 'readwrite');
    tx.objectStore(STORE_BEHAVIORS).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteBehaviorById(id: string): Promise<void> {
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_BEHAVIORS, 'readwrite');
    tx.objectStore(STORE_BEHAVIORS).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

/* ── localStorage helpers ── */
export function loadLS<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function saveLS<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota error
  }
}

export function getUILevel(): UILevel {
  const v = localStorage.getItem(LS_KEYS.UI_LEVEL);
  return v === 'full' ? 'full' : 'simple';
}
export function setUILevel(v: UILevel): void {
  localStorage.setItem(LS_KEYS.UI_LEVEL, v);
}

export function getMealMode(): MealMode {
  const v = localStorage.getItem(LS_KEYS.MEAL_MODE);
  return v === 'multi' ? 'multi' : 'single';
}
export function setMealMode(v: MealMode): void {
  localStorage.setItem(LS_KEYS.MEAL_MODE, v);
}

export function getMealUnit(): MealUnit {
  const v = localStorage.getItem(LS_KEYS.MEAL_UNIT);
  return v === 'g' || v === 'ml' ? v : 'serving';
}
export function setMealUnit(v: MealUnit): void {
  localStorage.setItem(LS_KEYS.MEAL_UNIT, v);
}

export function getFontScale(): number {
  const v = localStorage.getItem(LS_KEYS.FONT_SCALE);
  return v === '1.18' ? 1.18 : 1;
}
export function setFontScale(v: number): void {
  localStorage.setItem(LS_KEYS.FONT_SCALE, String(v));
}

export function getFavorites(): FavoriteMeal[] {
  return loadLS<FavoriteMeal[]>(LS_KEYS.FAVORITES, []);
}
export function setFavorites(favs: FavoriteMeal[]): void {
  saveLS(LS_KEYS.FAVORITES, favs);
}

export function getExercisePresets(): string[] {
  return loadLS<string[]>(LS_KEYS.EXERCISE_PRESETS, DEFAULT_EXERCISE_PRESETS);
}
export function setExercisePresets(list: string[]): void {
  saveLS(LS_KEYS.EXERCISE_PRESETS, list);
}

export function getSupplementPresets(): string[] {
  return loadLS<string[]>(LS_KEYS.SUPPLEMENT_PRESETS, DEFAULT_SUPPLEMENT_PRESETS);
}
export function setSupplementPresets(list: string[]): void {
  saveLS(LS_KEYS.SUPPLEMENT_PRESETS, list);
}

export function getLastProteinGrams(): number {
  return loadLS<number>(LS_KEYS.PROTEIN_LAST_GRAMS, 25);
}
export function setLastProteinGrams(g: number): void {
  saveLS(LS_KEYS.PROTEIN_LAST_GRAMS, g);
}

export function getCycleConfig(): CycleTrackingConfig {
  return loadLS<CycleTrackingConfig>(LS_KEYS.CYCLE_TRACKING, {
    enabled: false,
    lastPeriodStart: '',
    cycleLength: 28,
    periodLength: 5,
    historyStarts: [],
  });
}
export function setCycleConfig(cfg: CycleTrackingConfig): void {
  saveLS(LS_KEYS.CYCLE_TRACKING, cfg);
}

export function isTourDone(): boolean {
  return localStorage.getItem(LS_KEYS.TOUR_DONE) === '1';
}
export function setTourDone(done: boolean): void {
  if (done) localStorage.setItem(LS_KEYS.TOUR_DONE, '1');
  else localStorage.removeItem(LS_KEYS.TOUR_DONE);
}

export function getDailyGoals(): DailyGoals {
  return loadLS<DailyGoals>(LS_KEYS.DAILY_GOALS, DEFAULT_DAILY_GOALS);
}
export function setDailyGoals(goals: DailyGoals): void {
  saveLS(LS_KEYS.DAILY_GOALS, goals);
}

export interface BackupPayload {
  version: 1;
  exportedAt: string;
  meals: MealRecord[];
  behaviors: BehaviorRecord[];
  favorites: FavoriteMeal[];
  exercisePresets: string[];
  supplementPresets: string[];
  cycleConfig: CycleTrackingConfig;
  dailyGoals?: DailyGoals;
}

export async function createBackupPayload(): Promise<BackupPayload> {
  const [meals, behaviors] = await Promise.all([getAllMeals(), getAllBehaviors()]);
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    meals: meals.filter((m) => !m.isDemo),
    behaviors,
    favorites: getFavorites(),
    exercisePresets: getExercisePresets(),
    supplementPresets: getSupplementPresets(),
    cycleConfig: getCycleConfig(),
    dailyGoals: getDailyGoals(),
  };
}

/** Merge backup payload without overwriting existing records */
export async function mergeBackupPayload(payload: BackupPayload): Promise<{
  addedMeals: number;
  addedBehaviors: number;
}> {
  const [existingMeals, existingBehaviors] = await Promise.all([getAllMeals(), getAllBehaviors()]);
  const mealIds = new Set(existingMeals.map((m) => m.id));
  const behaviorIds = new Set(existingBehaviors.map((b) => b.id));

  let addedMeals = 0;
  for (const m of payload.meals || []) {
    if (!mealIds.has(m.id)) {
      await saveMeal(m);
      addedMeals++;
    }
  }

  let addedBehaviors = 0;
  for (const b of payload.behaviors || []) {
    if (!behaviorIds.has(b.id)) {
      await saveBehavior(b);
      addedBehaviors++;
    }
  }

  if (Array.isArray(payload.favorites)) {
    const current = getFavorites();
    const favIds = new Set(current.map((f) => f.id));
    const merged = [...current, ...payload.favorites.filter((f) => !favIds.has(f.id))];
    setFavorites(merged);
  }

  if (Array.isArray(payload.exercisePresets)) {
    const merged = Array.from(new Set([...getExercisePresets(), ...payload.exercisePresets]));
    setExercisePresets(merged);
  }

  if (Array.isArray(payload.supplementPresets)) {
    const merged = Array.from(new Set([...getSupplementPresets(), ...payload.supplementPresets]));
    setSupplementPresets(merged);
  }

  if (payload.dailyGoals && typeof payload.dailyGoals === 'object') {
    setDailyGoals({ ...DEFAULT_DAILY_GOALS, ...payload.dailyGoals });
  }

  return { addedMeals, addedBehaviors };
}

/** Compress uploaded image file to manageable JPEG dataUrl */
export function compressImageFile(file: File, maxDim = 1200, quality = 0.82): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(reader.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = reject;
      img.src = reader.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
