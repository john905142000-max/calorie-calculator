import React, { useRef, useState } from 'react';
import { Camera, ChevronLeft, ChevronRight, FileText, Image as ImageIcon, Plus } from 'lucide-react';
import {
  MEAL_SLOTS,
  TAG_META_MAP,
  type DiningFoodItem,
  type FavoriteMeal,
  type MealMode,
  type MealPhoto,
  type MealRecord,
  type MealSlot,
  type UILevel,
  type VipFoodItem,
} from '../types';
import {
  aggregateMealTotals,
  createEmptyFoodItem,
  formatDateDisplay,
  formatPortion,
  getNowTimeStr,
  getTodayStr,
  shiftDateStr,
} from '../utils/calculations';
import { compressImageFile } from '../utils/storage';
import { MealEditor } from './MealEditor';

interface MealsTabProps {
  meals: MealRecord[];
  mealMode: MealMode;
  onChangeMealMode: (m: MealMode) => void;
  uiLevel: UILevel;
  favorites: FavoriteMeal[];
  onOpenSettings: () => void;
  onOpenLookup: (targetIndex: number) => void;
  onSaveFavorite: (fav: FavoriteMeal) => void;
  onDeleteFavorite: (id: string) => void;
  onSaveMealAndExport: (meal: MealRecord) => Promise<void>;
  onExportDaySummary?: (dateStr: string) => Promise<void>;
  editingMeal: MealRecord | null;
  onSetEditingMeal: (meal: MealRecord | null) => void;
  lookupSelection: {
    targetIndex: number;
    dining?: DiningFoodItem;
    vip?: VipFoodItem;
    customGrams?: number;
    seq: number;
  } | null;
  tourTarget?: string;
}

export const MealsTab: React.FC<MealsTabProps> = ({
  meals,
  mealMode,
  onChangeMealMode,
  uiLevel,
  favorites,
  onOpenSettings,
  onOpenLookup,
  onSaveFavorite,
  onDeleteFavorite,
  onSaveMealAndExport,
  editingMeal,
  onSetEditingMeal,
  lookupSelection,
  tourTarget,
}) => {
  const [multiDate, setMultiDate] = useState<string>(getTodayStr());
  const [extraSlotCount, setExtraSlotCount] = useState<number>(3);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const albumInputRef = useRef<HTMLInputElement>(null);

  const getNextSuggestedSlot = (dateStr: string): MealSlot => {
    const dayMeals = meals.filter((m) => m.date === dateStr);
    const used = new Set(dayMeals.map((m) => m.slot));
    return MEAL_SLOTS.find((s) => !used.has(s)) || '第一餐';
  };

  const startNewMeal = (photos: MealPhoto[] = [], slotOverride?: MealSlot, dateOverride?: string) => {
    const targetDate = dateOverride || getTodayStr();
    const slot = slotOverride || getNextSuggestedSlot(targetDate);
    onSetEditingMeal({
      id: `meal-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      date: targetDate,
      time: getNowTimeStr(),
      slot,
      photos,
      items: [createEmptyFoodItem()],
      note: '',
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
  };

  const handlePhotoFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const photos: MealPhoto[] = [];
    for (const file of files) {
      const dataUrl = await compressImageFile(file);
      photos.push({
        id: `photo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        dataUrl,
        brightness: 100,
        contrast: 100,
      });
    }
    e.target.value = '';
    startNewMeal(photos);
  };

  if (editingMeal) {
    return (
      <MealEditor
        key={editingMeal.id}
        initialMeal={editingMeal}
        uiLevel={uiLevel}
        favorites={favorites}
        onOpenSettings={onOpenSettings}
        onOpenLookup={onOpenLookup}
        onSaveFavorite={onSaveFavorite}
        onDeleteFavorite={onDeleteFavorite}
        onSubmit={async (saved) => {
          await onSaveMealAndExport(saved);
          onSetEditingMeal(null);
        }}
        onCancel={() => onSetEditingMeal(null)}
        lookupSelection={lookupSelection}
      />
    );
  }

  const dayMeals = meals.filter((m) => m.date === multiDate);
  const visibleSlots = MEAL_SLOTS.slice(0, Math.max(3, extraSlotCount));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Mode Segmented Control */}
      <div
        className={`segmented-control ${tourTarget === 'mode-switch' ? 'tour-spotlight' : ''}`}
      >
        <button
          type="button"
          className={`segmented-btn ${mealMode === 'single' ? 'active' : ''}`}
          onClick={() => onChangeMealMode('single')}
        >
          記一餐（隨吃隨記）
        </button>
        <button
          type="button"
          className={`segmented-btn ${mealMode === 'multi' ? 'active' : ''}`}
          onClick={() => onChangeMealMode('multi')}
        >
          一次記好幾餐（整日補記）
        </button>
      </div>

      {mealMode === 'single' ? (
        <div
          className={`dashed-entry-card ${tourTarget === 'meal-entry-box' ? 'tour-spotlight' : ''}`}
        >
          <h1 className="serif-heading" style={{ margin: 0, fontSize: 'var(--text-display)' }}>
            今日飲食手札
          </h1>
          <p style={{ margin: 0, fontSize: 'var(--text-caption)', color: 'var(--text-secondary)', maxWidth: 340 }}>
            還沒記這餐？拍張照或寫幾個字就好。先記錄，再與營養師一起微調。
          </p>

          <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 10, marginTop: 4 }}>
            <button
              type="button"
              className="btn-primary"
              onClick={() => cameraInputRef.current?.click()}
            >
              <Camera size={18} strokeWidth={1.5} />
              拍照記錄
            </button>
            <button
              type="button"
              className="btn-secondary"
              style={{ width: '100%' }}
              onClick={() => albumInputRef.current?.click()}
            >
              <ImageIcon size={18} strokeWidth={1.5} />
              從相簿選擇（支援多張）
            </button>
            <button
              type="button"
              className="btn-ghost-link"
              style={{ justifyContent: 'center' }}
              onClick={() => startNewMeal([])}
            >
              <FileText size={15} strokeWidth={1.5} />
              改用文字記錄這餐
            </button>
          </div>

          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            style={{ display: 'none' }}
            onChange={handlePhotoFiles}
          />
          <input
            ref={albumInputRef}
            type="file"
            accept="image/*"
            multiple
            style={{ display: 'none' }}
            onChange={handlePhotoFiles}
          />
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {/* Date Navigator */}
          <div
            className="paper-card"
            style={{
              padding: 10,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 6,
            }}
          >
            <button
              type="button"
              className="pill-btn"
              onClick={() => setMultiDate((d) => shiftDateStr(d, -1))}
            >
              <ChevronLeft size={15} />
              前一天
            </button>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <input
                type="date"
                className="field-input tabular-nums"
                style={{ minHeight: 38, padding: '4px 8px', width: 'auto' }}
                value={multiDate}
                onChange={(e) => setMultiDate(e.target.value)}
              />
              {multiDate !== getTodayStr() && (
                <button
                  type="button"
                  className="pill-btn"
                  style={{ minHeight: 36 }}
                  onClick={() => setMultiDate(getTodayStr())}
                >
                  今天
                </button>
              )}
            </div>
            <button
              type="button"
              className="pill-btn"
              onClick={() => setMultiDate((d) => shiftDateStr(d, 1))}
            >
              後一天
              <ChevronRight size={15} />
            </button>
          </div>

          <div style={{ fontSize: 'var(--text-caption)', color: 'var(--text-secondary)', paddingLeft: 4 }}>
            {formatDateDisplay(multiDate)} ・ 已記錄 {dayMeals.length} 餐
          </div>

          {/* Meal Slot Cards */}
          {visibleSlots.map((slot) => {
            const existing = dayMeals.find((m) => m.slot === slot);
            const totals = existing ? aggregateMealTotals([existing]) : null;
            return (
              <div
                key={slot}
                className="paper-card"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: 'var(--text-h3)' }}>{slot}</div>
                  {existing ? (
                    <div style={{ fontSize: 'var(--text-caption)', color: 'var(--text-secondary)' }}>
                      {existing.items.map((i) => i.name || '未命名').join('、')}
                      {totals && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 4 }}>
                          {totals.grains > 0 && (
                            <span
                              className="tabular-nums"
                              style={{
                                fontSize: 'var(--text-micro)',
                                padding: '1px 7px',
                                borderRadius: 9999,
                                color: TAG_META_MAP.grains.fg,
                                backgroundColor: TAG_META_MAP.grains.bg,
                              }}
                            >
                              全穀 {formatPortion(totals.grains)}
                            </span>
                          )}
                          {totals.proteinTotal > 0 && (
                            <span
                              className="tabular-nums"
                              style={{
                                fontSize: 'var(--text-micro)',
                                padding: '1px 7px',
                                borderRadius: 9999,
                                color: TAG_META_MAP.protein_mid.fg,
                                backgroundColor: TAG_META_MAP.protein_mid.bg,
                              }}
                            >
                              豆魚蛋肉 {formatPortion(totals.proteinTotal)}
                            </span>
                          )}
                          {totals.vegetables > 0 && (
                            <span
                              className="tabular-nums"
                              style={{
                                fontSize: 'var(--text-micro)',
                                padding: '1px 7px',
                                borderRadius: 9999,
                                color: TAG_META_MAP.vegetables.fg,
                                backgroundColor: TAG_META_MAP.vegetables.bg,
                              }}
                            >
                              蔬菜 {formatPortion(totals.vegetables)}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div style={{ fontSize: 'var(--text-caption)', color: 'var(--text-muted)' }}>
                      未記錄
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  className={existing ? 'btn-secondary' : 'pill-btn'}
                  onClick={() => {
                    if (existing) onSetEditingMeal(existing);
                    else startNewMeal([], slot, multiDate);
                  }}
                >
                  {existing ? '編輯 / 產卡' : '補記這餐'}
                </button>
              </div>
            );
          })}

          {extraSlotCount < MEAL_SLOTS.length && (
            <button
              type="button"
              className="btn-secondary"
              style={{ width: '100%' }}
              onClick={() => setExtraSlotCount((c) => Math.min(MEAL_SLOTS.length, c + 1))}
            >
              <Plus size={16} strokeWidth={1.5} />
              再加一餐（最多十餐）
            </button>
          )}
        </div>
      )}
    </div>
  );
};
