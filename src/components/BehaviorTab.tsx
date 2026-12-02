import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import type { BehaviorRecord, CycleTrackingConfig, MealRecord } from '../types';
import { aggregateMealTotals, formatPortion, getCyclePhaseLabel, getTodayStr } from '../utils/calculations';
import { getLastProteinGrams, setLastProteinGrams } from '../utils/storage';

interface BehaviorTabProps {
  meals: MealRecord[];
  behaviors: BehaviorRecord[];
  exercisePresets: string[];
  supplementPresets: string[];
  cycleConfig: CycleTrackingConfig;
  onUpdateExercisePresets: (list: string[]) => void;
  onUpdateSupplementPresets: (list: string[]) => void;
  onSaveBehaviorAndExport: (record: BehaviorRecord, cycleBadge: string | null) => Promise<void>;
}

const WATER_QUICK = [250, 500, 750, 1000, 1500, 2000, 2500, 3000];
const SLEEP_DURATIONS = ['<6hr', '6-7hr', '7-8hr', '8hr+'] as const;
const SLEEP_QUALITIES = ['很好', '不錯', '還好', '不太好', '很差'] as const;
const BOWEL_COUNTS = ['沒有', '1次', '2次', '3次以上'] as const;
const SPECIAL_STATUSES = ['生病', '出差旅行', '聚餐應酬', '生理期', '其他'] as const;
const REFLECTION_PROMPTS = [
  '今天我做到了…',
  '我發現自己的改變是…',
  '今天想謝謝…',
  '卡住的地方是…，想請營養師幫我看',
  '明天想試試…',
];

function createDefaultBehavior(date: string): BehaviorRecord {
  return {
    id: date,
    date,
    waterMl: 0,
    hasHighProtein: false,
    highProteinCups: [],
    hasExercise: false,
    exercises: [],
    steps: null,
    sleepDuration: '',
    sleepQuality: '',
    bedtime: '',
    sleepNote: '',
    bowelCount: '',
    bowelNote: '',
    hasJunkFood: null,
    supplements: [],
    specialStatuses: [],
    specialOtherText: '',
    reflection: '',
    updatedAt: Date.now(),
  };
}

export const BehaviorTab: React.FC<BehaviorTabProps> = ({
  meals,
  behaviors,
  exercisePresets,
  supplementPresets,
  cycleConfig,
  onUpdateExercisePresets,
  onUpdateSupplementPresets,
  onSaveBehaviorAndExport,
}) => {
  const [date, setDate] = useState(getTodayStr());
  const [form, setForm] = useState<BehaviorRecord>(() => {
    return behaviors.find((b) => b.date === getTodayStr()) || createDefaultBehavior(getTodayStr());
  });
  const [newExercise, setNewExercise] = useState('');
  const [newSupplement, setNewSupplement] = useState('');

  useEffect(() => {
    const found = behaviors.find((b) => b.date === date);
    setForm(found || createDefaultBehavior(date));
  }, [date, behaviors]);

  const mealsForDay = useMemo(() => meals.filter((m) => m.date === date), [meals, date]);
  const totals = useMemo(() => aggregateMealTotals(mealsForDay), [mealsForDay]);
  const cycleBadge = useMemo(
    () => getCyclePhaseLabel(date, cycleConfig, form),
    [date, cycleConfig, form]
  );

  const hpTotalGrams = form.highProteinCups.reduce((s, c) => s + (c.grams || 0), 0);

  const toggleSpecial = (s: string) => {
    setForm((prev) => {
      const exists = prev.specialStatuses.includes(s);
      return {
        ...prev,
        specialStatuses: exists
          ? prev.specialStatuses.filter((x) => x !== s)
          : [...prev.specialStatuses, s],
      };
    });
  };

  const toggleSupplement = (s: string) => {
    setForm((prev) => {
      const exists = prev.supplements.includes(s);
      return {
        ...prev,
        supplements: exists ? prev.supplements.filter((x) => x !== s) : [...prev.supplements, s],
      };
    });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 10 }}>
        <div>
          <h1 className="serif-heading" style={{ margin: 0, fontSize: 'var(--text-display)' }}>
            行為指標紀錄表
          </h1>
          <div style={{ fontSize: 'var(--text-caption)', color: 'var(--text-secondary)' }}>
            每天記錄，每天進步一點點
          </div>
        </div>
        <input
          type="date"
          className="field-input tabular-nums"
          style={{ width: 'auto', minHeight: 40 }}
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
      </div>

      {cycleBadge && (
        <div
          style={{
            padding: '8px 14px',
            borderRadius: 9999,
            backgroundColor: 'var(--bg-fruits)',
            border: '1px solid var(--bd-fruits)',
            color: 'var(--fg-fruits)',
            fontSize: 'var(--text-caption)',
            fontWeight: 600,
            alignSelf: 'flex-start',
          }}
        >
          週期追蹤：{cycleBadge}
        </div>
      )}

      {/* Read-only Today Diet Summary */}
      <section className="paper-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span className="serif-heading" style={{ fontWeight: 600, fontSize: 'var(--text-h2)' }}>
            今日飲食彙總
          </span>
          <span className="tabular-nums" style={{ fontSize: 'var(--text-micro)', color: 'var(--text-muted)' }}>
            已記 {mealsForDay.length} 餐（唯讀自動加總）
          </span>
        </div>

        <div
          className="tabular-nums"
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 8,
            backgroundColor: 'var(--bg-inset)',
            padding: 12,
            borderRadius: 10,
            fontSize: 'var(--text-caption)',
          }}
        >
          <div>全穀雜糧：<strong>{formatPortion(totals.grains)} 份</strong></div>
          <div>
            豆魚蛋肉：<strong>{formatPortion(totals.proteinTotal)} 份</strong>
            <div style={{ fontSize: 'var(--text-micro)', color: 'var(--text-secondary)' }}>
              低 {formatPortion(totals.protein_low)} / 中 {formatPortion(totals.protein_mid)} / 高 {formatPortion(totals.protein_high)}
            </div>
          </div>
          <div>乳製品：<strong>{formatPortion(totals.dairy)} 份</strong></div>
          <div>蔬菜：<strong>{formatPortion(totals.vegetables)} 份</strong></div>
          <div>水果：<strong>{formatPortion(totals.fruits)} 份</strong></div>
          <div>油脂堅果：<strong>{formatPortion(totals.fats)} 份</strong></div>
          {totals.protein_powder > 0 && (
            <div>高蛋白粉：<strong>{formatPortion(totals.protein_powder)} 份</strong></div>
          )}
        </div>

        {totals.otherItems.length > 0 && (
          <div style={{ fontSize: 'var(--text-micro)', color: 'var(--text-muted)' }}>
            未計入份數（其他）：{totals.otherItems.join('、')}
          </div>
        )}
        {totals.unconvertedItems.length > 0 && (
          <div style={{ fontSize: 'var(--text-micro)', color: 'var(--status-warning)' }}>
            未換算項目：{totals.unconvertedItems.join('、')}
          </div>
        )}
      </section>

      {/* Water */}
      <section className="paper-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ fontWeight: 600 }}>喝水量（ml）</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {WATER_QUICK.map((ml) => (
            <button
              key={ml}
              type="button"
              className={`chip-pill tabular-nums ${form.waterMl === ml ? 'selected' : ''}`}
              onClick={() => setForm((p) => ({ ...p, waterMl: ml }))}
            >
              {ml >= 1000 ? `${ml / 1000}L` : `${ml}ml`}
            </button>
          ))}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <input
            type="number"
            inputMode="decimal"
            min={0}
            step={50}
            className="field-input tabular-nums"
            placeholder="自訂毫升數"
            value={form.waterMl || ''}
            onChange={(e) => setForm((p) => ({ ...p, waterMl: Math.max(0, Number(e.target.value) || 0) }))}
          />
          <span style={{ fontSize: 'var(--text-caption)', color: 'var(--text-secondary)' }}>ml</span>
        </div>
      </section>

      {/* High Protein */}
      <section className="paper-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ fontWeight: 600 }}>高蛋白飲品</div>
        <div className="segmented-control">
          <button
            type="button"
            className={`segmented-btn ${!form.hasHighProtein ? 'active' : ''}`}
            onClick={() => setForm((p) => ({ ...p, hasHighProtein: false }))}
          >
            沒喝
          </button>
          <button
            type="button"
            className={`segmented-btn ${form.hasHighProtein ? 'active' : ''}`}
            onClick={() =>
              setForm((p) => ({
                ...p,
                hasHighProtein: true,
                highProteinCups: p.highProteinCups.length
                  ? p.highProteinCups
                  : [{ id: `hp-${Date.now()}`, grams: getLastProteinGrams() }],
              }))
            }
          >
            有喝
          </button>
        </div>

        {form.hasHighProtein && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {form.highProteinCups.map((cup, idx) => (
              <div key={cup.id} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 'var(--text-caption)', width: 52 }}>第 {idx + 1} 杯</span>
                <input
                  type="number"
                  min={0}
                  className="field-input tabular-nums"
                  value={cup.grams}
                  onChange={(e) => {
                    const g = Math.max(0, Number(e.target.value) || 0);
                    setLastProteinGrams(g);
                    setForm((p) => ({
                      ...p,
                      highProteinCups: p.highProteinCups.map((c) =>
                        c.id === cup.id ? { ...c, grams: g } : c
                      ),
                    }));
                  }}
                />
                <span style={{ fontSize: 'var(--text-caption)' }}>g 蛋白質</span>
                {form.highProteinCups.length > 1 && (
                  <button
                    type="button"
                    className="icon-close-btn"
                    style={{ width: 34, height: 34 }}
                    onClick={() =>
                      setForm((p) => ({
                        ...p,
                        highProteinCups: p.highProteinCups.filter((c) => c.id !== cup.id),
                      }))
                    }
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            ))}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <button
                type="button"
                className="btn-secondary"
                style={{ minHeight: 36 }}
                onClick={() =>
                  setForm((p) => ({
                    ...p,
                    highProteinCups: [
                      ...p.highProteinCups,
                      { id: `hp-${Date.now()}`, grams: getLastProteinGrams() },
                    ],
                  }))
                }
              >
                <Plus size={14} />
                加一杯
              </button>
              <span className="tabular-nums" style={{ fontSize: 'var(--text-caption)', fontWeight: 600 }}>
                合計 {form.highProteinCups.length} 杯（{hpTotalGrams}g）
              </span>
            </div>
          </div>
        )}
      </section>

      {/* Exercise */}
      <section className="paper-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ fontWeight: 600 }}>運動</div>
        <div className="segmented-control">
          <button
            type="button"
            className={`segmented-btn ${!form.hasExercise ? 'active' : ''}`}
            onClick={() => setForm((p) => ({ ...p, hasExercise: false }))}
          >
            沒有運動
          </button>
          <button
            type="button"
            className={`segmented-btn ${form.hasExercise ? 'active' : ''}`}
            onClick={() => setForm((p) => ({ ...p, hasExercise: true }))}
          >
            有運動
          </button>
        </div>

        {form.hasExercise && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {exercisePresets.map((ex) => {
                const active = form.exercises.some((e) => e.name === ex);
                return (
                  <button
                    key={ex}
                    type="button"
                    className={`chip-pill ${active ? 'selected' : ''}`}
                    onClick={() =>
                      setForm((p) => ({
                        ...p,
                        exercises: active
                          ? p.exercises.filter((e) => e.name !== ex)
                          : [...p.exercises, { id: `ex-${Date.now()}-${ex}`, name: ex, minutes: 30 }],
                      }))
                    }
                  >
                    {ex}
                  </button>
                );
              })}
            </div>
            {form.exercises.map((ex) => (
              <div key={ex.id} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ flex: 1, fontSize: 'var(--text-caption)', fontWeight: 600 }}>{ex.name}</span>
                <input
                  type="number"
                  min={1}
                  className="field-input tabular-nums"
                  style={{ width: 84, minHeight: 36 }}
                  value={ex.minutes}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      exercises: p.exercises.map((x) =>
                        x.id === ex.id ? { ...x, minutes: Math.max(1, Number(e.target.value) || 0) } : x
                      ),
                    }))
                  }
                />
                <span style={{ fontSize: 'var(--text-caption)' }}>分鐘</span>
              </div>
            ))}
            <div style={{ display: 'flex', gap: 6 }}>
              <input
                type="text"
                className="field-input"
                placeholder="新增自訂運動項目"
                value={newExercise}
                onChange={(e) => setNewExercise(e.target.value)}
              />
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  const t = newExercise.trim();
                  if (!t) return;
                  if (!exercisePresets.includes(t)) onUpdateExercisePresets([...exercisePresets, t]);
                  setForm((p) => ({
                    ...p,
                    exercises: [...p.exercises, { id: `ex-${Date.now()}`, name: t, minutes: 30 }],
                  }));
                  setNewExercise('');
                }}
              >
                新增
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Steps */}
      <section className="paper-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ fontWeight: 600 }}>走路步數</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <input
            type="number"
            inputMode="numeric"
            min={0}
            className="field-input tabular-nums"
            placeholder="例如：8000"
            value={form.steps ?? ''}
            onChange={(e) =>
              setForm((p) => ({
                ...p,
                steps: e.target.value === '' ? null : Math.max(0, Number(e.target.value) || 0),
              }))
            }
          />
          <span style={{ fontSize: 'var(--text-caption)', color: 'var(--text-secondary)' }}>步</span>
        </div>
      </section>

      {/* Sleep */}
      <section className="paper-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ fontWeight: 600 }}>睡眠紀錄</div>
        <div style={{ fontSize: 'var(--text-micro)', color: 'var(--text-secondary)' }}>睡眠時數</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {SLEEP_DURATIONS.map((d) => (
            <button
              key={d}
              type="button"
              className={`chip-pill tabular-nums ${form.sleepDuration === d ? 'selected' : ''}`}
              onClick={() => setForm((p) => ({ ...p, sleepDuration: d }))}
            >
              {d}
            </button>
          ))}
        </div>
        <div style={{ fontSize: 'var(--text-micro)', color: 'var(--text-secondary)' }}>睡眠品質</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {SLEEP_QUALITIES.map((q) => (
            <button
              key={q}
              type="button"
              className={`chip-pill ${form.sleepQuality === q ? 'selected' : ''}`}
              onClick={() => setForm((p) => ({ ...p, sleepQuality: q }))}
            >
              {q}
            </button>
          ))}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.6fr', gap: 8 }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 'var(--text-micro)' }}>
            <span>就寢時間</span>
            <input
              type="time"
              className="field-input tabular-nums"
              value={form.bedtime}
              onChange={(e) => setForm((p) => ({ ...p, bedtime: e.target.value }))}
            />
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 'var(--text-micro)' }}>
            <span>睡眠備註</span>
            <input
              type="text"
              className="field-input"
              placeholder="例：淺眠、做夢、中途醒來"
              value={form.sleepNote}
              onChange={(e) => setForm((p) => ({ ...p, sleepNote: e.target.value }))}
            />
          </label>
        </div>
      </section>

      {/* Bowel & Junk Food */}
      <section className="paper-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ fontWeight: 600 }}>排便狀況</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {BOWEL_COUNTS.map((c) => (
            <button
              key={c}
              type="button"
              className={`chip-pill ${form.bowelCount === c ? 'selected' : ''}`}
              onClick={() => setForm((p) => ({ ...p, bowelCount: c }))}
            >
              {c}
            </button>
          ))}
        </div>
        <input
          type="text"
          className="field-input"
          placeholder="選填軟硬度描述（如：成形順暢、偏硬、偏軟）"
          value={form.bowelNote}
          onChange={(e) => setForm((p) => ({ ...p, bowelNote: e.target.value }))}
        />

        <div style={{ fontWeight: 600, marginTop: 4 }}>垃圾食物</div>
        <div className="segmented-control">
          <button
            type="button"
            className={`segmented-btn ${form.hasJunkFood === false ? 'active' : ''}`}
            onClick={() => setForm((p) => ({ ...p, hasJunkFood: false }))}
          >
            沒有吃
          </button>
          <button
            type="button"
            className={`segmented-btn ${form.hasJunkFood === true ? 'active' : ''}`}
            onClick={() => setForm((p) => ({ ...p, hasJunkFood: true }))}
          >
            有吃
          </button>
        </div>
      </section>

      {/* Supplements */}
      <section className="paper-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ fontWeight: 600 }}>保健品 / 藥物</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {supplementPresets.map((sup) => {
            const selected = form.supplements.includes(sup);
            return (
              <div
                key={sup}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  borderRadius: 9999,
                  border: `1px solid ${selected ? 'var(--text-primary)' : 'var(--border-hairline)'}`,
                  backgroundColor: selected ? 'var(--text-primary)' : 'var(--bg-surface)',
                  color: selected ? 'var(--text-inverse)' : 'var(--text-secondary)',
                  paddingRight: 6,
                }}
              >
                <button
                  type="button"
                  onClick={() => toggleSupplement(sup)}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    color: 'inherit',
                    padding: '6px 10px',
                    fontSize: 'var(--text-caption)',
                    fontWeight: selected ? 600 : 500,
                    cursor: 'pointer',
                  }}
                >
                  {sup}
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateSupplementPresets(supplementPresets.filter((x) => x !== sup))}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    color: 'inherit',
                    opacity: 0.65,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    padding: 4,
                  }}
                  aria-label={`移除${sup}`}
                >
                  <X size={12} />
                </button>
              </div>
            );
          })}
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <input
            type="text"
            className="field-input"
            placeholder="新增常用保健品或藥物"
            value={newSupplement}
            onChange={(e) => setNewSupplement(e.target.value)}
          />
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              const t = newSupplement.trim();
              if (!t) return;
              if (!supplementPresets.includes(t)) onUpdateSupplementPresets([...supplementPresets, t]);
              if (!form.supplements.includes(t)) setForm((p) => ({ ...p, supplements: [...p.supplements, t] }));
              setNewSupplement('');
            }}
          >
            新增
          </button>
        </div>
      </section>

      {/* Special Status */}
      <section className="paper-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ fontWeight: 600 }}>特殊狀況（選填）</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {SPECIAL_STATUSES.map((st) => (
            <button
              key={st}
              type="button"
              className={`chip-pill ${form.specialStatuses.includes(st) ? 'selected' : ''}`}
              onClick={() => toggleSpecial(st)}
            >
              {st}
            </button>
          ))}
        </div>
        {form.specialStatuses.includes('其他') && (
          <input
            type="text"
            maxLength={20}
            className="field-input"
            placeholder="請簡述其他特殊狀況（20 字內）"
            value={form.specialOtherText}
            onChange={(e) => setForm((p) => ({ ...p, specialOtherText: e.target.value }))}
          />
        )}
      </section>

      {/* Reflection */}
      <section className="paper-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ fontWeight: 600 }}>今天的心得（必填）</div>
        <div style={{ fontSize: 'var(--text-caption)', color: 'var(--text-secondary)' }}>
          今天有什麼想留給自己、或想請營養師看看的小發現？點下方引導句型可快速填入：
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {REFLECTION_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              className="chip-pill"
              onClick={() =>
                setForm((p) => ({
                  ...p,
                  reflection: p.reflection ? `${p.reflection}\n${prompt}` : prompt,
                }))
              }
            >
              {prompt}
            </button>
          ))}
        </div>
        <textarea
          className="field-textarea"
          placeholder="寫下今天的心得..."
          value={form.reflection}
          onChange={(e) => setForm((p) => ({ ...p, reflection: e.target.value }))}
        />
      </section>

      <button
        type="button"
        className="btn-primary"
        disabled={!form.reflection.trim()}
        onClick={() =>
          onSaveBehaviorAndExport({ ...form, id: date, date, updatedAt: Date.now() }, cycleBadge)
        }
      >
        完成行為紀錄並產生卡片
      </button>
    </div>
  );
};
