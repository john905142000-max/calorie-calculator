import React, { useRef, useState } from 'react';
import {
  Bookmark,
  Calculator,
  Camera,
  Clock,
  Plus,
  Search,
  Sliders,
  Star,
  Trash2,
} from 'lucide-react';
import { findVipByName, searchFoodDatabase, TOTAL_DB_ITEMS } from '../data/db';
import {
  FOOD_TAGS,
  MEAL_SLOTS,
  TAG_META_MAP,
  type DiningFoodItem,
  type FavoriteMeal,
  type FoodItemEntry,
  type FoodTagKey,
  type MealPhoto,
  type MealRecord,
  type MealSlot,
  type MealUnit,
  type UILevel,
  type VipFoodItem,
} from '../types';
import {
  calculateFromNutrition,
  computeGramConversion,
  createEmptyFoodItem,
  getDefaultRefWeightForTag,
  getNowTimeStr,
  mapDiningToTags,
  mapVipToTag,
  parseVipWeight,
  type NutritionCalcCategory,
} from '../utils/calculations';
import { compressImageFile } from '../utils/storage';
import { NumericInput } from './NumericInput';

interface MealEditorProps {
  initialMeal: MealRecord;
  uiLevel: UILevel;
  favorites: FavoriteMeal[];
  onOpenSettings: () => void;
  onOpenLookup: (targetIndex: number) => void;
  onSaveFavorite: (fav: FavoriteMeal) => void;
  onDeleteFavorite: (id: string) => void;
  onSubmit: (meal: MealRecord) => void;
  onCancel?: () => void;
  lookupSelection: {
    targetIndex: number;
    dining?: DiningFoodItem;
    vip?: VipFoodItem;
    customGrams?: number;
    seq: number;
  } | null;
}

export const MealEditor: React.FC<MealEditorProps> = ({
  initialMeal,
  uiLevel,
  favorites,
  onOpenSettings,
  onOpenLookup,
  onSaveFavorite,
  onDeleteFavorite,
  onSubmit,
  onCancel,
  lookupSelection,
}) => {
  const [meal, setMeal] = useState<MealRecord>(initialMeal);
  const [showFavorites, setShowFavorites] = useState(false);
  const [showNote, setShowNote] = useState(Boolean(initialMeal.note));
  const [editingPhotoId, setEditingPhotoId] = useState<string | null>(null);
  const [activeAutocompleteIdx, setActiveAutocompleteIdx] = useState<number | null>(null);
  const [calcOpenIdx, setCalcOpenIdx] = useState<number | null>(null);
  const [calcCategory, setCalcCategory] = useState<NutritionCalcCategory>('mixed_balanced');
  const [calcCarbs, setCalcCarbs] = useState('');
  const [calcProtein, setCalcProtein] = useState('');
  const [calcFat, setCalcFat] = useState('');
  const [favSavedMsg, setFavSavedMsg] = useState('');
  const [activePhotoIndex, setActivePhotoIndex] = useState<number>(0);

  const addPhotoInputRef = useRef<HTMLInputElement>(null);
  const lastAppliedSeq = useRef<number>(0);

  // Sync external lookup modal selection
  if (lookupSelection && lookupSelection.seq !== lastAppliedSeq.current) {
    lastAppliedSeq.current = lookupSelection.seq;
    const idx = lookupSelection.targetIndex;
    if (lookupSelection.dining) {
      const d = lookupSelection.dining;
      const { tags, tagPortions } = mapDiningToTags(d);
      setMeal((prev) => {
        const items = [...prev.items];
        if (items[idx]) {
          items[idx] = {
            ...items[idx],
            name: `${d.store} ${d.name}`,
            unit: 'serving',
            amount: 1,
            tags,
            tagPortions,
            source: 'dining',
            diningItemId: d.id,
            unconverted: false,
          };
        }
        return { ...prev, items };
      });
    } else if (lookupSelection.vip) {
      const v = lookupSelection.vip;
      const tag = mapVipToTag(v);
      const { refWeight, rangeHint } = parseVipWeight(v.weight_g);
      const fallback = getDefaultRefWeightForTag(tag);
      const rw = refWeight ?? fallback.weight;
      const rUnit: 'g' | 'ml' = v.unit === 'ml' ? 'ml' : fallback.unit;
      const customG = lookupSelection.customGrams;
      const conv = customG !== undefined ? computeGramConversion(customG, rw) : null;
      setMeal((prev) => {
        const items = [...prev.items];
        if (items[idx]) {
          items[idx] = {
            ...items[idx],
            name: v.name,
            unit: customG !== undefined ? rUnit : 'serving',
            amount: customG !== undefined ? customG : rw,
            refWeight: rw,
            refWeightUnit: rUnit,
            rangeHint,
            manualOverride: false,
            tags: [tag],
            tagPortions: { [tag]: conv ? conv.rounded : 1 },
            source: 'vip',
            vipItemId: v.id,
            unconverted: false,
          };
        }
        return { ...prev, items };
      });
    }
  }

  const handleAddPhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const compressed: MealPhoto[] = [];
    for (const file of files) {
      const dataUrl = await compressImageFile(file);
      compressed.push({
        id: `photo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        dataUrl,
        brightness: 100,
        contrast: 100,
      });
    }
    setMeal((prev) => ({ ...prev, photos: [...prev.photos, ...compressed] }));
    e.target.value = '';
  };

  const updateItem = (idx: number, updater: (item: FoodItemEntry) => FoodItemEntry) => {
    setMeal((prev) => {
      const items = prev.items.map((it, i) => (i === idx ? updater(it) : it));
      return { ...prev, items };
    });
  };

  const handleNameChange = (idx: number, name: string) => {
    setActiveAutocompleteIdx(idx);
    updateItem(idx, (it) => {
      if (it.unit === 'g' || it.unit === 'ml') {
        const vipMatch = findVipByName(name);
        if (vipMatch) {
          const { refWeight, rangeHint } = parseVipWeight(vipMatch.weight_g);
          const tag = it.tags[0] || mapVipToTag(vipMatch);
          const rw = refWeight ?? it.refWeight ?? getDefaultRefWeightForTag(tag).weight;
          const conv = computeGramConversion(it.amount, rw);
          return {
            ...it,
            name,
            refWeight: rw,
            refWeightUnit: vipMatch.unit === 'ml' ? 'ml' : 'g',
            rangeHint,
            tags: it.tags.length ? it.tags : [tag],
            tagPortions:
              conv && !it.manualOverride
                ? { ...it.tagPortions, [tag]: conv.rounded }
                : it.tagPortions,
            source: 'vip',
            vipItemId: vipMatch.id,
            unconverted: false,
          };
        }
      }
      return { ...it, name };
    });
  };

  const handleUnitChange = (idx: number, nextUnit: MealUnit) => {
    updateItem(idx, (it) => {
      if (nextUnit === 'serving') {
        return { ...it, unit: 'serving', unconverted: false };
      }
      const vipMatch = findVipByName(it.name);
      const parsed = vipMatch ? parseVipWeight(vipMatch.weight_g) : { refWeight: null };
      const primaryTag = it.tags[0] || (vipMatch ? mapVipToTag(vipMatch) : undefined);
      const fallback = getDefaultRefWeightForTag(primaryTag);
      const rw = it.refWeight || parsed.refWeight || fallback.weight;
      const amt = it.unit === 'serving' ? rw : it.amount;
      const conv = computeGramConversion(amt, rw);
      const activeTag = primaryTag || 'grains';
      return {
        ...it,
        unit: nextUnit,
        amount: amt,
        refWeight: rw,
        refWeightUnit: nextUnit,
        rangeHint: parsed.rangeHint ?? it.rangeHint,
        manualOverride: false,
        tags: it.tags.length ? it.tags : [activeTag],
        tagPortions: conv ? { ...it.tagPortions, [activeTag]: conv.rounded } : it.tagPortions,
        source: vipMatch ? 'vip' : it.source,
        vipItemId: vipMatch?.id ?? it.vipItemId,
        unconverted: false,
      };
    });
  };

  const handleWeightAmountChange = (idx: number, rawVal: number) => {
    const val = Math.max(0, rawVal);
    updateItem(idx, (it) => {
      const primaryTag = it.tags[0] || 'grains';
      const rw = it.refWeight || getDefaultRefWeightForTag(primaryTag).weight;
      const conv = computeGramConversion(val, rw);
      return {
        ...it,
        amount: val,
        refWeight: rw,
        manualOverride: false,
        tags: it.tags.length ? it.tags : [primaryTag],
        tagPortions: conv ? { ...it.tagPortions, [primaryTag]: conv.rounded } : it.tagPortions,
        unconverted: false,
      };
    });
  };

  const handleRefWeightChange = (idx: number, rawRef: number) => {
    const rw = Math.max(1, rawRef);
    updateItem(idx, (it) => {
      const primaryTag = it.tags[0] || 'grains';
      const conv = computeGramConversion(it.amount, rw);
      return {
        ...it,
        refWeight: rw,
        rangeHint: undefined,
        manualOverride: false,
        tags: it.tags.length ? it.tags : [primaryTag],
        tagPortions: conv ? { ...it.tagPortions, [primaryTag]: conv.rounded } : it.tagPortions,
      };
    });
  };

  const toggleTag = (idx: number, tag: FoodTagKey) => {
    updateItem(idx, (it) => {
      const exists = it.tags.includes(tag);
      if (exists) {
        const nextTags = it.tags.filter((t) => t !== tag);
        const nextPortions = { ...it.tagPortions };
        delete nextPortions[tag];
        return { ...it, tags: nextTags, tagPortions: nextPortions };
      } else {
        const nextTags = [...it.tags, tag];
        let initialPortion = it.tagPortions[tag] ?? 1;
        let rw = it.refWeight;
        if ((it.unit === 'g' || it.unit === 'ml') && nextTags.length === 1) {
          rw = rw || getDefaultRefWeightForTag(tag).weight;
          const conv = computeGramConversion(it.amount, rw);
          if (conv) initialPortion = conv.rounded;
        }
        return {
          ...it,
          refWeight: rw,
          tags: nextTags,
          tagPortions: { ...it.tagPortions, [tag]: initialPortion },
        };
      }
    });
  };

  const stepTagPortion = (idx: number, tag: FoodTagKey, delta: number) => {
    updateItem(idx, (it) => {
      const cur = it.tagPortions[tag] ?? 0;
      const next = Math.max(0, Math.round((cur + delta) * 100) / 100);
      return {
        ...it,
        manualOverride: it.unit !== 'serving' ? true : it.manualOverride,
        tagPortions: { ...it.tagPortions, [tag]: next },
      };
    });
  };

  const applyNutritionCalc = (idx: number) => {
    const { tags, tagPortions } = calculateFromNutrition({
      category: calcCategory,
      carbsG: Number(calcCarbs) || 0,
      proteinG: Number(calcProtein) || 0,
      fatG: Number(calcFat) || 0,
    });
    updateItem(idx, (it) => ({
      ...it,
      unit: 'serving',
      tags,
      tagPortions,
      source: 'nutrition',
      unconverted: false,
    }));
    setCalcOpenIdx(null);
    setCalcCarbs('');
    setCalcProtein('');
    setCalcFat('');
  };

  const hasValidFood = meal.items.some((it) => it.name.trim().length > 0 && (it.tags.length > 0 || it.amount > 0));

  const handleSaveAsFavorite = () => {
    if (!hasValidFood) return;
    const title = meal.items
      .map((i) => i.name.trim())
      .filter(Boolean)
      .slice(0, 3)
      .join('＋');
    onSaveFavorite({
      id: `fav-${Date.now()}`,
      title: title || '常用餐點組合',
      items: meal.items.map((i) => ({ ...i })),
      note: meal.note,
      createdAt: Date.now(),
    });
    setFavSavedMsg('已存成我的最愛，下次可一鍵帶入。');
    setTimeout(() => setFavSavedMsg(''), 2500);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Photo Strip */}
      <section className="paper-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontWeight: 600, fontSize: 'var(--text-h3)' }}>餐點照片</span>
          <button
            type="button"
            className="btn-secondary"
            style={{ minHeight: 38, padding: '4px 12px' }}
            onClick={() => addPhotoInputRef.current?.click()}
          >
            <Camera size={15} strokeWidth={1.5} />
            加照片
          </button>
          <input
            ref={addPhotoInputRef}
            type="file"
            accept="image/*"
            multiple
            style={{ display: 'none' }}
            onChange={handleAddPhotos}
          />
        </div>

        {meal.photos.length > 0 ? (
          <>
            <div className="scroll-x-row" style={{ gap: 10 }}>
              {meal.photos.map((p, pIdx) => {
                const isSelected = activePhotoIndex === pIdx;
                return (
                  <div
                    key={p.id}
                    style={{
                      position: 'relative',
                      width: 112,
                      flexShrink: 0,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 4,
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => setActivePhotoIndex(pIdx)}
                      style={{
                        position: 'relative',
                        padding: 0,
                        border: isSelected ? '2.5px solid var(--accent-primary)' : '1px solid var(--border-hairline)',
                        borderRadius: 10,
                        overflow: 'hidden',
                        background: 'transparent',
                        cursor: 'pointer',
                        width: 112,
                        height: 112,
                      }}
                      aria-label={`選擇照片 ${pIdx + 1}`}
                    >
                      <img
                        src={p.dataUrl}
                        alt={`餐點照片 ${pIdx + 1}`}
                        style={{
                          width: '100%',
                          height: '100%',
                          objectFit: 'cover',
                          display: 'block',
                          filter: `brightness(${p.brightness}%) contrast(${p.contrast}%)`,
                        }}
                      />
                      <span
                        style={{
                          position: 'absolute',
                          top: 6,
                          left: 6,
                          padding: '2px 8px',
                          borderRadius: 9999,
                          fontSize: 11,
                          fontWeight: 700,
                          backgroundColor: isSelected ? 'var(--accent-primary)' : 'rgba(17, 24, 39, 0.72)',
                          color: '#FFFFFF',
                        }}
                      >
                        照片 {pIdx + 1}
                      </span>
                    </button>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button
                        type="button"
                        className="pill-btn"
                        style={{ minHeight: 30, fontSize: 'var(--text-micro)', flex: 1, padding: '0 6px' }}
                        onClick={() => setEditingPhotoId(editingPhotoId === p.id ? null : p.id)}
                      >
                        <Sliders size={12} />
                        調光
                      </button>
                      <button
                        type="button"
                        className="pill-btn"
                        style={{ minHeight: 30, padding: '0 8px', color: 'var(--status-danger)' }}
                        onClick={() => {
                          setMeal((prev) => {
                            const nextPhotos = prev.photos.filter((_, i) => i !== pIdx);
                            const nextItems = prev.items.map((it) => {
                              const cur = typeof it.photoIndex === 'number' ? it.photoIndex : 0;
                              let nextIdx = cur;
                              if (nextPhotos.length === 0) nextIdx = 0;
                              else if (cur === pIdx) nextIdx = Math.max(0, Math.min(nextPhotos.length - 1, pIdx - 1));
                              else if (cur > pIdx) nextIdx = cur - 1;
                              return { ...it, photoIndex: nextIdx };
                            });
                            return { ...prev, photos: nextPhotos, items: nextItems };
                          });
                          setActivePhotoIndex((cur) => Math.max(0, cur >= pIdx && cur > 0 ? cur - 1 : cur));
                        }}
                        aria-label={`刪除照片 ${pIdx + 1}`}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {editingPhotoId &&
              meal.photos
                .filter((p) => p.id === editingPhotoId)
                .map((p) => (
                  <div
                    key={p.id}
                    style={{
                      padding: 10,
                      borderRadius: 8,
                      backgroundColor: 'var(--bg-inset)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8,
                      fontSize: 'var(--text-micro)',
                    }}
                  >
                    <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ width: 48 }}>亮度</span>
                      <input
                        type="range"
                        min={60}
                        max={160}
                        value={p.brightness}
                        onChange={(e) =>
                          setMeal((prev) => ({
                            ...prev,
                            photos: prev.photos.map((x) =>
                              x.id === p.id ? { ...x, brightness: Number(e.target.value) } : x
                            ),
                          }))
                        }
                        style={{ flex: 1 }}
                      />
                      <span className="tabular-nums">{p.brightness}%</span>
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ width: 48 }}>對比</span>
                      <input
                        type="range"
                        min={70}
                        max={150}
                        value={p.contrast}
                        onChange={(e) =>
                          setMeal((prev) => ({
                            ...prev,
                            photos: prev.photos.map((x) =>
                              x.id === p.id ? { ...x, contrast: Number(e.target.value) } : x
                            ),
                          }))
                        }
                        style={{ flex: 1 }}
                      />
                      <span className="tabular-nums">{p.contrast}%</span>
                    </label>
                  </div>
                ))}

            <div style={{ fontSize: 'var(--text-micro)', color: 'var(--text-muted)' }}>
              照片於送出前僅暫存於本頁，完成編輯後請點擊「完成並產生餐卡」封存。
            </div>
          </>
        ) : (
          <div style={{ fontSize: 'var(--text-caption)', color: 'var(--text-muted)' }}>
            沒拍到照也沒關係，把吃的食物寫下來就好。
          </div>
        )}
      </section>

      {/* Date, Time, Slot */}
      <section className="paper-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.2fr) minmax(0, 1fr) auto', gap: 6, alignItems: 'center' }}>
          <input
            type="date"
            className="field-input tabular-nums"
            value={meal.date}
            onChange={(e) => setMeal((prev) => ({ ...prev, date: e.target.value }))}
          />
          <input
            type="time"
            className="field-input tabular-nums"
            value={meal.time}
            onChange={(e) => setMeal((prev) => ({ ...prev, time: e.target.value }))}
          />
          <button
            type="button"
            className="btn-secondary"
            onClick={() => setMeal((prev) => ({ ...prev, time: getNowTimeStr() }))}
          >
            <Clock size={14} strokeWidth={1.5} />
            現在
          </button>
        </div>

        <div className="scroll-x-row">
          {MEAL_SLOTS.map((slot: MealSlot) => (
            <button
              key={slot}
              type="button"
              className={`chip-pill ${meal.slot === slot ? 'selected' : ''}`}
              onClick={() => setMeal((prev) => ({ ...prev, slot }))}
            >
              {slot}
            </button>
          ))}
        </div>
      </section>

      {/* Toolbar: Version + Lookup + Favorites */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
        <button type="button" className="pill-btn" onClick={onOpenSettings}>
          目前：{uiLevel === 'simple' ? '簡單版' : '完整版'} ▾
        </button>
        <div style={{ display: 'flex', gap: 6 }}>
          <button type="button" className="pill-btn" onClick={() => onOpenLookup(0)}>
            <Search size={14} strokeWidth={1.5} />
            分類速查 ({TOTAL_DB_ITEMS}筆)
          </button>
          <button
            type="button"
            className={`pill-btn ${showFavorites ? 'active' : ''}`}
            onClick={() => setShowFavorites((v) => !v)}
          >
            <Star size={14} strokeWidth={1.5} />
            我的最愛 ({favorites.length})
          </button>
        </div>
      </div>

      {/* Favorites Drawer */}
      {showFavorites && (
        <section className="paper-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontWeight: 600, fontSize: 'var(--text-caption)' }}>我的最愛餐點組合</span>
            <button
              type="button"
              className="btn-secondary"
              style={{ minHeight: 34, padding: '2px 10px', fontSize: 'var(--text-micro)' }}
              disabled={!hasValidFood}
              onClick={handleSaveAsFavorite}
            >
              <Bookmark size={13} strokeWidth={1.5} />
              把這餐存成最愛
            </button>
          </div>
          {favSavedMsg && (
            <div style={{ fontSize: 'var(--text-micro)', color: 'var(--accent-secondary)' }}>{favSavedMsg}</div>
          )}
          {favorites.length === 0 ? (
            <div style={{ fontSize: 'var(--text-micro)', color: 'var(--text-muted)' }}>
              尚未儲存常用餐點。填好食物後點「把這餐存成最愛」，下次就能一鍵帶入。
            </div>
          ) : (
            favorites.map((fav) => (
              <div
                key={fav.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  padding: '8px 10px',
                  borderRadius: 8,
                  backgroundColor: 'var(--bg-inset)',
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    setMeal((prev) => ({
                      ...prev,
                      items: fav.items.map((it) => ({
                        ...it,
                        id: `food-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                      })),
                      note: fav.note || prev.note,
                    }));
                    setShowFavorites(false);
                  }}
                  style={{
                    flex: 1,
                    textAlign: 'left',
                    border: 'none',
                    background: 'transparent',
                    cursor: 'pointer',
                    fontWeight: 600,
                    fontSize: 'var(--text-caption)',
                    color: 'var(--text-primary)',
                  }}
                >
                  {fav.title}（{fav.items.length} 項）
                </button>
                <button
                  type="button"
                  className="icon-close-btn"
                  style={{ width: 32, height: 32 }}
                  onClick={() => onDeleteFavorite(fav.id)}
                  aria-label="刪除最愛"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))
          )}
        </section>
      )}

      {/* Food Items List */}
      {meal.items.map((item, idx) => {
        const suggestions =
          activeAutocompleteIdx === idx && item.name.trim().length >= 1
            ? searchFoodDatabase(item.name, 5)
            : { dining: [], vip: [] };
        const hasSuggestions = suggestions.dining.length > 0 || suggestions.vip.length > 0;
        const primaryTag = item.tags[0] || 'grains';
        const effectiveRefWeight = item.refWeight || getDefaultRefWeightForTag(primaryTag).weight;
        const gramConv =
          item.unit !== 'serving' ? computeGramConversion(item.amount, effectiveRefWeight) : null;

        return (
          <section
            key={item.id}
            className="paper-card"
            style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontWeight: 600, fontSize: 'var(--text-caption)', color: 'var(--text-secondary)' }}>
                第 {idx + 1} 個食物
              </span>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  className="btn-ghost-link"
                  style={{ minHeight: 32, padding: '0 6px', fontSize: 'var(--text-micro)' }}
                  onClick={() => onOpenLookup(idx)}
                >
                  記不住分類？查一下
                </button>
                {meal.items.length > 1 && (
                  <button
                    type="button"
                    className="icon-close-btn"
                    style={{ width: 32, height: 32 }}
                    onClick={() =>
                      setMeal((prev) => ({ ...prev, items: prev.items.filter((_, i) => i !== idx) }))
                    }
                    aria-label="移除食物"
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            </div>

            {/* Multi-photo assignment selector */}
            {meal.photos.length > 1 && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 'var(--text-micro)', color: 'var(--text-secondary)', fontWeight: 600 }}>
                  對應照片：
                </span>
                {meal.photos.map((p, pIdx) => {
                  const assignedIdx = typeof item.photoIndex === 'number' ? item.photoIndex : 0;
                  const isAssigned = assignedIdx === pIdx;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      className={`chip-pill ${isAssigned ? 'selected' : ''}`}
                      style={{ minHeight: 32, padding: '2px 10px', fontSize: 'var(--text-micro)' }}
                      onClick={() => updateItem(idx, (it) => ({ ...it, photoIndex: pIdx }))}
                    >
                      照片 {pIdx + 1}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Name Input + Autocomplete */}
            <div style={{ position: 'relative' }}>
              <input
                type="text"
                className="field-input"
                placeholder="輸入食物名稱（例如：雞胸肉、水餃、地瓜）"
                value={item.name}
                onFocus={() => setActiveAutocompleteIdx(idx)}
                onChange={(e) => handleNameChange(idx, e.target.value)}
              />
              {hasSuggestions && (
                <div
                  style={{
                    position: 'absolute',
                    left: 0,
                    right: 0,
                    top: 'calc(100% + 4px)',
                    zIndex: 20,
                    backgroundColor: 'var(--bg-elevated)',
                    border: '1px solid var(--border-strong)',
                    borderRadius: 10,
                    boxShadow: 'var(--shadow-popover)',
                    maxHeight: 240,
                    overflowY: 'auto',
                  }}
                >
                  {suggestions.dining.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => {
                        const { tags, tagPortions } = mapDiningToTags(d);
                        updateItem(idx, (it) => ({
                          ...it,
                          name: `${d.store} ${d.name}`,
                          unit: 'serving',
                          amount: 1,
                          tags,
                          tagPortions,
                          source: 'dining',
                          diningItemId: d.id,
                          unconverted: false,
                        }));
                        setActiveAutocompleteIdx(null);
                      }}
                      style={{
                        width: '100%',
                        textAlign: 'left',
                        padding: '9px 12px',
                        border: 'none',
                        borderBottom: '1px solid var(--border-hairline)',
                        background: 'transparent',
                        cursor: 'pointer',
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: 8,
                        fontSize: 'var(--text-caption)',
                      }}
                    >
                      <span>
                        <strong style={{ color: 'var(--accent-primary)' }}>[外食 · {d.store}]</strong> {d.name}
                      </span>
                      <span className="tabular-nums" style={{ color: 'var(--text-muted)' }}>
                        {d.kcal} kcal
                      </span>
                    </button>
                  ))}
                  {suggestions.vip.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => {
                        const tag = mapVipToTag(v);
                        const { refWeight, rangeHint } = parseVipWeight(v.weight_g);
                        const rw = refWeight ?? getDefaultRefWeightForTag(tag).weight;
                        const rUnit: 'g' | 'ml' = v.unit === 'ml' ? 'ml' : 'g';
                        updateItem(idx, (it) => ({
                          ...it,
                          name: v.name,
                          unit: it.unit,
                          amount: it.unit === 'serving' ? 1 : rw,
                          refWeight: rw,
                          refWeightUnit: rUnit,
                          rangeHint,
                          manualOverride: false,
                          tags: [tag],
                          tagPortions: { [tag]: 1 },
                          source: 'vip',
                          vipItemId: v.id,
                          unconverted: false,
                        }));
                        setActiveAutocompleteIdx(null);
                      }}
                      style={{
                        width: '100%',
                        textAlign: 'left',
                        padding: '9px 12px',
                        border: 'none',
                        borderBottom: '1px solid var(--border-hairline)',
                        background: 'transparent',
                        cursor: 'pointer',
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: 8,
                        fontSize: 'var(--text-caption)',
                      }}
                    >
                      <span>
                        <strong style={{ color: 'var(--accent-secondary)' }}>[代換表 · {v.food_group.replace('類', '')}]</strong>{' '}
                        {v.name}
                      </span>
                      <span className="tabular-nums" style={{ color: 'var(--text-muted)' }}>
                        {v.weight_g ? `1份=${v.weight_g}${v.unit}` : v.household_measure}
                      </span>
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setActiveAutocompleteIdx(null)}
                    style={{
                      width: '100%',
                      padding: 6,
                      border: 'none',
                      backgroundColor: 'var(--bg-inset)',
                      color: 'var(--text-muted)',
                      fontSize: 'var(--text-micro)',
                      cursor: 'pointer',
                    }}
                  >
                    收起建議
                  </button>
                </div>
              )}
            </div>

            {/* First-Class Dual Mode: 份數 vs 克數/ml 自動換算 (Always visible by default) */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', gap: 4 }}>
                  {(['serving', 'g', 'ml'] as MealUnit[]).map((u) => (
                    <button
                      key={u}
                      type="button"
                      className={`chip-pill ${item.unit === u ? 'selected' : ''}`}
                      style={{ minHeight: 34, padding: '2px 12px' }}
                      onClick={() => handleUnitChange(idx, u)}
                    >
                      {u === 'serving' ? '依份數' : `依 ${u} 換算`}
                    </button>
                  ))}
                </div>
                {item.manualOverride && item.unit !== 'serving' && (
                  <span style={{ fontSize: 'var(--text-micro)', color: 'var(--accent-ochre)', fontWeight: 600 }}>
                    已手動微調
                  </span>
                )}
              </div>

              {item.unit !== 'serving' && (
                <div
                  style={{
                    padding: 10,
                    borderRadius: 10,
                    backgroundColor: 'var(--bg-inset)',
                    border: '1px solid var(--border-hairline)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    <label style={{ display: 'flex', flexDirection: 'column', gap: 3, fontSize: 'var(--text-micro)' }}>
                      <span style={{ color: 'var(--text-secondary)' }}>實際攝取 ({item.unit})</span>
                      <NumericInput
                        min={0}
                        className="field-input tabular-nums"
                        style={{ minHeight: 38, padding: '4px 8px' }}
                        value={item.amount}
                        onChange={(num) => handleWeightAmountChange(idx, num)}
                      />
                    </label>
                    <label style={{ display: 'flex', flexDirection: 'column', gap: 3, fontSize: 'var(--text-micro)' }}>
                      <span style={{ color: 'var(--text-secondary)' }}>每份基準 ({item.unit}/份)</span>
                      <NumericInput
                        min={1}
                        className="field-input tabular-nums"
                        style={{ minHeight: 38, padding: '4px 8px' }}
                        value={effectiveRefWeight}
                        onChange={(num) => handleRefWeightChange(idx, num)}
                      />
                    </label>
                  </div>

                  {item.rangeHint && (
                    <div style={{ fontSize: 'var(--text-micro)', color: 'var(--text-muted)' }}>
                      {item.rangeHint}（可修改基準）
                    </div>
                  )}

                  {gramConv && (
                    <div className="formula-badge tabular-nums">
                      <span>{gramConv.formulaText}</span>
                      <span>自動填入份數</span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* 10 Semantic Food Group Tags */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {FOOD_TAGS.map((tag) => {
                const selected = item.tags.includes(tag.key);
                return (
                  <button
                    key={tag.key}
                    type="button"
                    onClick={() => toggleTag(idx, tag.key)}
                    style={{
                      minHeight: 34,
                      padding: '4px 11px',
                      borderRadius: 9999,
                      border: `1px solid ${selected ? tag.fg : tag.bd}`,
                      backgroundColor: selected ? tag.fg : tag.bg,
                      color: selected ? '#FCFBF8' : tag.fg,
                      fontSize: 'var(--text-micro)',
                      fontWeight: 600,
                      cursor: 'pointer',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    {tag.label}
                  </button>
                );
              })}
            </div>

            {/* Per-tag 0.25 Steppers */}
            {item.tags.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {item.tags.map((tagKey) => {
                  const meta = TAG_META_MAP[tagKey];
                  const val = item.tagPortions[tagKey] ?? 0;
                  return (
                    <div
                      key={tagKey}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        padding: '6px 10px',
                        borderRadius: 8,
                        backgroundColor: 'var(--bg-inset)',
                      }}
                    >
                      <span style={{ fontSize: 'var(--text-caption)', fontWeight: 600, color: meta.fg }}>
                        {meta.label}
                      </span>
                      {tagKey === 'other' ? (
                        <span style={{ fontSize: 'var(--text-micro)', color: 'var(--text-muted)' }}>
                          未計入六大類份數
                        </span>
                      ) : (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <div className="stepper">
                            <button
                              type="button"
                              className="stepper-btn"
                              onClick={() => stepTagPortion(idx, tagKey, -0.25)}
                              aria-label={`減少${meta.label}份數`}
                            >
                              −
                            </button>
                            <NumericInput
                              min={0}
                              className="stepper-input tabular-nums"
                              aria-label={`${meta.label}份數`}
                              value={val}
                              onChange={(n) => {
                                updateItem(idx, (it) => ({
                                  ...it,
                                  manualOverride: it.unit !== 'serving' ? true : it.manualOverride,
                                  tagPortions: { ...it.tagPortions, [tagKey]: n },
                                }));
                              }}
                            />
                            <button
                              type="button"
                              className="stepper-btn"
                              onClick={() => stepTagPortion(idx, tagKey, 0.25)}
                              aria-label={`增加${meta.label}份數`}
                            >
                              ＋
                            </button>
                          </div>
                          <span style={{ fontSize: 'var(--text-micro)', color: 'var(--text-secondary)' }}>份</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Full Mode: Nutrition Label Calculator */}
            {uiLevel === 'full' && (
              <div>
                <button
                  type="button"
                  className="btn-ghost-link"
                  style={{ minHeight: 34, padding: 0, fontSize: 'var(--text-micro)' }}
                  onClick={() => setCalcOpenIdx(calcOpenIdx === idx ? null : idx)}
                >
                  <Calculator size={14} strokeWidth={1.5} />
                  找不到你的牌子或口味？用營養成分推算份數
                </button>
                {calcOpenIdx === idx && (
                  <div
                    style={{
                      marginTop: 8,
                      padding: 12,
                      borderRadius: 10,
                      backgroundColor: 'var(--bg-inset)',
                      border: '1px solid var(--border-hairline)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8,
                    }}
                  >
                    <select
                      className="field-select"
                      value={calcCategory}
                      onChange={(e) => setCalcCategory(e.target.value as NutritionCalcCategory)}
                    >
                      <option value="mixed_balanced">混合類／便當／水餃／飯糰</option>
                      <option value="mixed_meat">加工肉製品（香腸／培根／火腿）</option>
                      <option value="grains">純穀物／澱粉／麵包點心</option>
                      <option value="protein">純豆魚蛋肉</option>
                      <option value="dairy">乳品類</option>
                      <option value="fruits">水果類</option>
                      <option value="vegetables">蔬菜類</option>
                      <option value="fats">油脂／堅果種子</option>
                    </select>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                      <NumericInput
                        min={0}
                        placeholder="碳水 (g)"
                        className="field-input tabular-nums"
                        value={calcCarbs === '' ? null : Number(calcCarbs)}
                        onNullableChange={(n) => setCalcCarbs(n === null ? '' : String(n))}
                      />
                      <NumericInput
                        min={0}
                        placeholder="蛋白質 (g)"
                        className="field-input tabular-nums"
                        value={calcProtein === '' ? null : Number(calcProtein)}
                        onNullableChange={(n) => setCalcProtein(n === null ? '' : String(n))}
                      />
                      <NumericInput
                        min={0}
                        placeholder="脂肪 (g)"
                        className="field-input tabular-nums"
                        value={calcFat === '' ? null : Number(calcFat)}
                        onNullableChange={(n) => setCalcFat(n === null ? '' : String(n))}
                      />
                    </div>
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => applyNutritionCalc(idx)}
                    >
                      依 Ia(n) 規則自動推算並帶入
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>
        );
      })}

      {/* Add Food / Add Note */}
      <div style={{ display: 'flex', gap: 8 }}>
        <button
          type="button"
          className="btn-secondary"
          style={{ flex: 1 }}
          onClick={() =>
            setMeal((prev) => ({
              ...prev,
              items: [
                ...prev.items,
                { ...createEmptyFoodItem(), photoIndex: activePhotoIndex },
              ],
            }))
          }
        >
          <Plus size={16} strokeWidth={1.5} />
          新增食物
        </button>
        <button
          type="button"
          className="btn-secondary"
          onClick={() => setShowNote((v) => !v)}
        >
          {showNote ? '隱藏備註' : '＋ 加備註'}
        </button>
      </div>

      {showNote && (
        <textarea
          className="field-textarea"
          placeholder="想補充給營養師的備註（例如：去皮、醬料減半、外食聚餐）"
          value={meal.note}
          onChange={(e) => setMeal((prev) => ({ ...prev, note: e.target.value }))}
        />
      )}

      <div style={{ fontSize: 'var(--text-micro)', color: 'var(--text-muted)', textAlign: 'center' }}>
        抓個大概也沒關係，送出後仍可隨時修改。
      </div>

      <div style={{ display: 'flex', gap: 8 }}>
        {onCancel && (
          <button type="button" className="btn-secondary" onClick={onCancel}>
            取消
          </button>
        )}
        <button
          type="button"
          className="btn-primary"
          disabled={!hasValidFood}
          onClick={() =>
            onSubmit({
              ...meal,
              updatedAt: Date.now(),
            })
          }
        >
          完成並產生餐卡
        </button>
      </div>
    </div>
  );
};
