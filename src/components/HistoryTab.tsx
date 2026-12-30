import React, { useMemo, useState } from 'react';
import { BarChart2, ChevronLeft, ChevronRight, Edit3, Image as ImageIcon, Trash2 } from 'lucide-react';
import { TAG_META_MAP, type BehaviorRecord, type MealRecord } from '../types';
import {
  aggregateMealTotals,
  formatDateDisplay,
  formatPortion,
  formatShortDate,
  getTodayStr,
  getWeekRange,
  shiftDateStr,
} from '../utils/calculations';
import { computeNutrientsForItems, getItemsForPhoto } from '../utils/nutrition';

interface HistoryTabProps {
  meals: MealRecord[];
  behaviors: BehaviorRecord[];
  onEditMeal: (meal: MealRecord) => void;
  onExportMealCard: (meal: MealRecord) => Promise<void>;
  onDeleteMeal: (id: string) => Promise<void>;
  onExportBehaviorCard: (behavior: BehaviorRecord) => Promise<void>;
  onDeleteBehavior: (id: string) => Promise<void>;
  onExportWeeklyCard: (start: string, end: string, weekMeals: MealRecord[], weekBehaviors: BehaviorRecord[]) => Promise<void>;
}

export const HistoryTab: React.FC<HistoryTabProps> = ({
  meals,
  behaviors,
  onEditMeal,
  onExportMealCard,
  onDeleteMeal,
  onExportBehaviorCard,
  onDeleteBehavior,
  onExportWeeklyCard,
}) => {
  const [anchorDate, setAnchorDate] = useState(getTodayStr());
  const week = useMemo(() => getWeekRange(anchorDate), [anchorDate]);

  const weekMeals = useMemo(
    () => meals.filter((m) => m.date >= week.start && m.date <= week.end),
    [meals, week]
  );
  const weekBehaviors = useMemo(
    () => behaviors.filter((b) => b.date >= week.start && b.date <= week.end),
    [behaviors, week]
  );

  const groupedByDate = useMemo(() => {
    const datesDesc = [...week.days].reverse();
    return datesDesc
      .map((d) => ({
        date: d,
        meals: weekMeals.filter((m) => m.date === d).sort((a, b) => a.time.localeCompare(b.time)),
        behavior: weekBehaviors.find((b) => b.date === d) || null,
      }))
      .filter((g) => g.meals.length > 0 || g.behavior !== null);
  }, [week.days, weekMeals, weekBehaviors]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <h1 className="serif-heading" style={{ margin: 0, fontSize: 'var(--text-display)' }}>
        歷史紀錄
      </h1>

      {/* Weekly Switcher */}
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
          onClick={() => setAnchorDate((d) => shiftDateStr(d, -7))}
        >
          <ChevronLeft size={15} />
          上週
        </button>
        <div className="tabular-nums" style={{ fontSize: 'var(--text-caption)', fontWeight: 600 }}>
          {formatShortDate(week.start)} － {formatShortDate(week.end)}
        </div>
        <button
          type="button"
          className="pill-btn"
          onClick={() => setAnchorDate((d) => shiftDateStr(d, 7))}
        >
          下週
          <ChevronRight size={15} />
        </button>
      </div>

      {/* Weekly Summary & Export */}
      <div
        className="paper-card"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          flexWrap: 'wrap',
        }}
      >
        <div className="tabular-nums" style={{ fontSize: 'var(--text-caption)', color: 'var(--text-secondary)' }}>
          本週統計：<strong>飲食 {weekMeals.length} 餐</strong> ・ <strong>行為 {weekBehaviors.length} 天</strong>
        </div>
        <button
          type="button"
          className="btn-secondary"
          disabled={weekMeals.length === 0 && weekBehaviors.length === 0}
          onClick={() => onExportWeeklyCard(week.start, week.end, weekMeals, weekBehaviors)}
        >
          <BarChart2 size={16} strokeWidth={1.5} />
          產生本週總結圖
        </button>
      </div>

      {/* Daily Timeline */}
      {groupedByDate.length === 0 ? (
        <div className="paper-card" style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 28 }}>
          本週尚無飲食或行為紀錄。
        </div>
      ) : (
        groupedByDate.map((group) => (
          <div key={group.date} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div
              className="tabular-nums"
              style={{
                fontSize: 'var(--text-caption)',
                fontWeight: 600,
                color: 'var(--text-secondary)',
                paddingLeft: 4,
              }}
            >
              {group.date === getTodayStr() ? '今天' : formatDateDisplay(group.date)} ·{' '}
              {group.meals.length + (group.behavior ? 1 : 0)} 筆
            </div>

            {group.meals.map((meal) => {
              const totals = aggregateMealTotals([meal]);
              return (
                <div
                  key={meal.id}
                  className="paper-card"
                  style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ fontWeight: 600 }}>
                      <span className="tabular-nums" style={{ color: 'var(--text-muted)', marginRight: 6 }}>
                        {meal.time}
                      </span>
                      {meal.slot}｜{meal.items.map((i) => i.name || '未命名').join('、')}
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                    {totals.grains > 0 && (
                      <span
                        className="tabular-nums"
                        style={{
                          fontSize: 'var(--text-micro)',
                          padding: '2px 8px',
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
                          padding: '2px 8px',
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
                          padding: '2px 8px',
                          borderRadius: 9999,
                          color: TAG_META_MAP.vegetables.fg,
                          backgroundColor: TAG_META_MAP.vegetables.bg,
                        }}
                      >
                        蔬菜 {formatPortion(totals.vegetables)}
                      </span>
                    )}
                    {totals.fruits > 0 && (
                      <span
                        className="tabular-nums"
                        style={{
                          fontSize: 'var(--text-micro)',
                          padding: '2px 8px',
                          borderRadius: 9999,
                          color: TAG_META_MAP.fruits.fg,
                          backgroundColor: TAG_META_MAP.fruits.bg,
                        }}
                      >
                        水果 {formatPortion(totals.fruits)}
                      </span>
                    )}
                    {totals.fats > 0 && (
                      <span
                        className="tabular-nums"
                        style={{
                          fontSize: 'var(--text-micro)',
                          padding: '2px 8px',
                          borderRadius: 9999,
                          color: TAG_META_MAP.fats.fg,
                          backgroundColor: TAG_META_MAP.fats.bg,
                        }}
                      >
                        油脂 {formatPortion(totals.fats)}
                      </span>
                    )}
                  </div>

                  {/* Per-Photo Separate Breakdown with Nutrients */}
                  {meal.photos.length > 0 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 4 }}>
                      {meal.photos.map((photo, pIdx) => {
                        const pItems = getItemsForPhoto(meal.items, pIdx, meal.photos.length);
                        const pNutrients = computeNutrientsForItems(pItems);
                        const pTotals = aggregateMealTotals([{ ...meal, items: pItems }]);
                        return (
                          <div
                            key={photo.id}
                            style={{
                              borderRadius: 10,
                              border: '1px solid var(--border-hairline)',
                              backgroundColor: 'var(--bg-inset)',
                              overflow: 'hidden',
                            }}
                          >
                            <div style={{ position: 'relative' }}>
                              <img
                                src={photo.dataUrl}
                                alt={`${meal.slot} 照片 ${pIdx + 1}`}
                                style={{
                                  width: '100%',
                                  maxHeight: 220,
                                  objectFit: 'cover',
                                  display: 'block',
                                  filter: `brightness(${photo.brightness}%) contrast(${photo.contrast}%)`,
                                }}
                              />
                              {meal.photos.length > 1 && (
                                <span
                                  style={{
                                    position: 'absolute',
                                    top: 8,
                                    left: 8,
                                    padding: '2px 9px',
                                    borderRadius: 9999,
                                    fontSize: 11,
                                    fontWeight: 700,
                                    backgroundColor: 'rgba(17, 24, 39, 0.75)',
                                    color: '#FFFFFF',
                                  }}
                                >
                                  照片 {pIdx + 1} / {meal.photos.length}
                                </span>
                              )}
                            </div>
                            <div style={{ padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 6 }}>
                              <div style={{ fontSize: 'var(--text-caption)', fontWeight: 600 }}>
                                {pItems.length > 0
                                  ? pItems.map((i) => i.name || '未命名').join('、')
                                  : '尚未指定食物'}
                              </div>
                              <div
                                className="tabular-nums"
                                style={{
                                  display: 'flex',
                                  flexWrap: 'wrap',
                                  gap: 8,
                                  fontSize: 'var(--text-micro)',
                                  color: 'var(--text-secondary)',
                                }}
                              >
                                <strong style={{ color: 'var(--accent-primary)' }}>{pNutrients.kcal} kcal</strong>
                                <span>碳水 {pNutrients.carbsG}g</span>
                                <span>蛋白質 {pNutrients.proteinG}g</span>
                                <span>脂肪 {pNutrients.fatG}g</span>
                              </div>
                              {pItems.length > 0 && (
                                <div className="tabular-nums" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                                  {[
                                    pTotals.grains > 0 ? `全穀 ${formatPortion(pTotals.grains)}份` : '',
                                    pTotals.proteinTotal > 0 ? `豆魚蛋肉 ${formatPortion(pTotals.proteinTotal)}份` : '',
                                    pTotals.dairy > 0 ? `乳品 ${formatPortion(pTotals.dairy)}份` : '',
                                    pTotals.vegetables > 0 ? `蔬菜 ${formatPortion(pTotals.vegetables)}份` : '',
                                    pTotals.fruits > 0 ? `水果 ${formatPortion(pTotals.fruits)}份` : '',
                                    pTotals.fats > 0 ? `油脂 ${formatPortion(pTotals.fats)}份` : '',
                                  ]
                                    .filter(Boolean)
                                    .join(' · ')}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                    <button type="button" className="pill-btn" onClick={() => onEditMeal(meal)}>
                      <Edit3 size={13} />
                      修改
                    </button>
                    <button type="button" className="pill-btn" onClick={() => onExportMealCard(meal)}>
                      <ImageIcon size={13} />
                      存圖 / 分享
                    </button>
                    <button
                      type="button"
                      className="pill-btn"
                      style={{ color: 'var(--status-danger)' }}
                      onClick={() => onDeleteMeal(meal.id)}
                    >
                      <Trash2 size={13} />
                      刪除
                    </button>
                  </div>
                </div>
              );
            })}

            {group.behavior && (
              <div
                className="paper-card"
                style={{
                  borderColor: 'var(--accent-secondary)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
              >
                <div style={{ fontWeight: 600, color: 'var(--accent-secondary)' }}>
                  每日行為指標卡
                </div>
                <div className="tabular-nums" style={{ fontSize: 'var(--text-caption)', color: 'var(--text-secondary)' }}>
                  喝水 {group.behavior.waterMl} ml ·{' '}
                  {group.behavior.hasExercise ? '有運動' : '無運動'} ·{' '}
                  {group.behavior.steps !== null ? `${group.behavior.steps.toLocaleString()} 步` : '未填步數'}
                </div>
                <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    className="pill-btn"
                    onClick={() => onExportBehaviorCard(group.behavior!)}
                  >
                    <ImageIcon size={13} />
                    存圖 / 分享
                  </button>
                  <button
                    type="button"
                    className="pill-btn"
                    style={{ color: 'var(--status-danger)' }}
                    onClick={() => onDeleteBehavior(group.behavior!.id)}
                  >
                    <Trash2 size={13} />
                    刪除
                  </button>
                </div>
              </div>
            )}
          </div>
        ))
      )}
    </div>
  );
};
