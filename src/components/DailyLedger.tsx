import React, { useMemo, useState } from 'react';
import { ArrowRight, ChevronDown, ChevronUp, Plus, Scale, Target } from 'lucide-react';
import { vipItems } from '../data/db';
import {
  FOOD_TAGS,
  TAG_META_MAP,
  type DailyGoals,
  type FoodItemEntry,
  type FoodTagKey,
  type MealRecord,
  type VipFoodItem,
} from '../types';
import {
  aggregateMealTotals,
  computeGramConversion,
  formatPortion,
  getDefaultRefWeightForTag,
  getGoalGapStatus,
  mapVipToTag,
  parseVipWeight,
} from '../utils/calculations';

interface DailyLedgerProps {
  variant: 'desktop' | 'mobile';
  todayMealsCount: number;
  todayBehaviorDone: boolean;
  mealsForDate: MealRecord[];
  dailyGoals: DailyGoals;
  onOpenGoals: () => void;
  onGoBehavior: () => void;
  onInsertConvertedFood: (item: FoodItemEntry) => void;
}

export const DailyLedger: React.FC<DailyLedgerProps> = ({
  variant,
  todayMealsCount,
  todayBehaviorDone,
  mealsForDate,
  dailyGoals,
  onOpenGoals,
  onGoBehavior,
  onInsertConvertedFood,
}) => {
  const [mobileShowConverter, setMobileShowConverter] = useState(false);

  // Quick Converter state
  const [qcQuery, setQcQuery] = useState('');
  const [qcSelectedVip, setQcSelectedVip] = useState<VipFoodItem | null>(null);
  const [qcTag, setQcTag] = useState<FoodTagKey>('protein_low');
  const [qcRefWeight, setQcRefWeight] = useState<number>(30);
  const [qcUnit, setQcUnit] = useState<'g' | 'ml'>('g');
  const [qcGrams, setQcGrams] = useState<number>(120);
  const [qcRangeHint, setQcRangeHint] = useState<string>('');
  const [qcShowDropdown, setQcShowDropdown] = useState(false);

  const totals = useMemo(() => aggregateMealTotals(mealsForDate), [mealsForDate]);

  const rows = useMemo(
    () => [
      {
        key: 'grains',
        label: '全穀雜糧',
        shortLabel: '全穀',
        intake: totals.grains,
        target: dailyGoals.grains,
        color: TAG_META_MAP.grains.fg,
      },
      {
        key: 'protein',
        label: '豆魚蛋肉',
        shortLabel: '豆魚蛋肉',
        intake: totals.proteinTotal,
        target: dailyGoals.protein,
        color: TAG_META_MAP.protein_mid.fg,
        sub: `低${formatPortion(totals.protein_low)} / 中${formatPortion(totals.protein_mid)} / 高${formatPortion(totals.protein_high)}`,
      },
      {
        key: 'dairy',
        label: '乳品',
        shortLabel: '乳品',
        intake: totals.dairy,
        target: dailyGoals.dairy,
        color: TAG_META_MAP.dairy.fg,
      },
      {
        key: 'vegetables',
        label: '蔬菜',
        shortLabel: '蔬菜',
        intake: totals.vegetables,
        target: dailyGoals.vegetables,
        color: TAG_META_MAP.vegetables.fg,
      },
      {
        key: 'fruits',
        label: '水果',
        shortLabel: '水果',
        intake: totals.fruits,
        target: dailyGoals.fruits,
        color: TAG_META_MAP.fruits.fg,
      },
      {
        key: 'fats',
        label: '油脂堅果',
        shortLabel: '油脂',
        intake: totals.fats,
        target: dailyGoals.fats,
        color: TAG_META_MAP.fats.fg,
      },
    ],
    [totals, dailyGoals]
  );

  const vipMatches = useMemo(() => {
    const q = qcQuery.trim().toLowerCase();
    if (!q) return [];
    return vipItems
      .filter(
        (v) =>
          v.food_group !== '概念說明' &&
          ((v.name ?? '').toLowerCase().includes(q) || (v.sub_group ?? '').toLowerCase().includes(q))
      )
      .slice(0, 6);
  }, [qcQuery]);

  const conv = useMemo(() => computeGramConversion(qcGrams, qcRefWeight), [qcGrams, qcRefWeight]);

  const handleSelectVip = (v: VipFoodItem) => {
    const tag = mapVipToTag(v);
    const { refWeight, rangeHint } = parseVipWeight(v.weight_g);
    const fallback = getDefaultRefWeightForTag(tag);
    setQcSelectedVip(v);
    setQcQuery(v.name);
    setQcTag(tag);
    setQcRefWeight(refWeight ?? fallback.weight);
    setQcUnit(v.unit === 'ml' ? 'ml' : fallback.unit);
    setQcRangeHint(rangeHint || '');
    setQcShowDropdown(false);
  };

  const handleSelectTag = (tag: FoodTagKey) => {
    setQcSelectedVip(null);
    setQcTag(tag);
    const def = getDefaultRefWeightForTag(tag);
    setQcRefWeight(def.weight);
    setQcUnit(def.unit);
    setQcRangeHint('');
  };

  const handleInsert = () => {
    if (!conv) return;
    const tag = qcTag;
    const newItem: FoodItemEntry = {
      id: `food-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: qcQuery.trim() || TAG_META_MAP[tag].label,
      unit: qcUnit,
      amount: qcGrams,
      tags: [tag],
      tagPortions: { [tag]: conv.rounded },
      source: qcSelectedVip ? 'vip' : 'manual',
      vipItemId: qcSelectedVip?.id,
      refWeight: qcRefWeight,
      refWeightUnit: qcUnit,
      rangeHint: qcRangeHint || undefined,
      unconverted: false,
    };
    onInsertConvertedFood(newItem);
  };

  const quickConverterCard = (
    <section className="paper-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <Scale size={16} strokeWidth={1.5} style={{ color: 'var(--accent-primary)' }} />
        <h3 className="serif-heading" style={{ margin: 0, fontSize: 'var(--text-h3)' }}>
          即時克數代換試算
        </h3>
      </div>

      <div style={{ position: 'relative' }}>
        <input
          type="text"
          className="field-input"
          placeholder="搜尋 VIP 食材（如：雞胸肉、地瓜、白飯）"
          value={qcQuery}
          onFocus={() => setQcShowDropdown(true)}
          onChange={(e) => {
            setQcQuery(e.target.value);
            setQcSelectedVip(null);
            setQcShowDropdown(true);
          }}
        />
        {qcShowDropdown && vipMatches.length > 0 && (
          <div
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: 'calc(100% + 4px)',
              zIndex: 25,
              backgroundColor: 'var(--bg-elevated)',
              border: '1px solid var(--border-strong)',
              borderRadius: 10,
              boxShadow: 'var(--shadow-popover)',
              maxHeight: 200,
              overflowY: 'auto',
            }}
          >
            {vipMatches.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => handleSelectVip(v)}
                style={{
                  width: '100%',
                  textAlign: 'left',
                  padding: '8px 10px',
                  border: 'none',
                  borderBottom: '1px solid var(--border-hairline)',
                  background: 'transparent',
                  cursor: 'pointer',
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: 'var(--text-micro)',
                }}
              >
                <span>{v.name}</span>
                <span className="tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  {v.weight_g ? `${v.weight_g}${v.unit || 'g'}/份` : v.household_measure}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="scroll-x-row">
        {FOOD_TAGS.filter((t) => t.isSixGroup).map((tag) => (
          <button
            key={tag.key}
            type="button"
            onClick={() => handleSelectTag(tag.key)}
            style={{
              minHeight: 32,
              padding: '2px 10px',
              borderRadius: 9999,
              border: `1px solid ${qcTag === tag.key ? tag.fg : tag.bd}`,
              backgroundColor: qcTag === tag.key ? tag.fg : tag.bg,
              color: qcTag === tag.key ? '#FFFFFF' : tag.fg,
              fontSize: 'var(--text-micro)',
              fontWeight: 600,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            {tag.shortLabel}
          </button>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 3, fontSize: 'var(--text-micro)' }}>
          <span style={{ color: 'var(--text-secondary)' }}>實際重量 ({qcUnit})</span>
          <input
            type="number"
            inputMode="decimal"
            min={0}
            step={5}
            className="field-input tabular-nums"
            style={{ minHeight: 40 }}
            value={qcGrams}
            onChange={(e) => setQcGrams(Math.max(0, Number(e.target.value) || 0))}
          />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 3, fontSize: 'var(--text-micro)' }}>
          <span style={{ color: 'var(--text-secondary)' }}>每份基準 ({qcUnit}/份)</span>
          <input
            type="number"
            inputMode="decimal"
            min={1}
            step={1}
            className="field-input tabular-nums"
            style={{ minHeight: 40 }}
            value={qcRefWeight}
            onChange={(e) => setQcRefWeight(Math.max(1, Number(e.target.value) || 1))}
          />
        </label>
      </div>

      {qcRangeHint && (
        <div style={{ fontSize: 'var(--text-micro)', color: 'var(--text-muted)' }}>{qcRangeHint}</div>
      )}

      {conv && (
        <div className="formula-badge tabular-nums">
          <span>{conv.formulaText}</span>
          <span>{TAG_META_MAP[qcTag].shortLabel}</span>
        </div>
      )}

      <button type="button" className="btn-secondary" style={{ width: '100%' }} onClick={handleInsert}>
        <Plus size={15} strokeWidth={1.5} />
        直接帶入目前餐點
      </button>
    </section>
  );

  if (variant === 'desktop') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <section
          className="paper-card"
          style={{ display: 'flex', flexDirection: 'column', gap: 12, boxShadow: 'var(--shadow-card)' }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <div>
              <h2 className="serif-heading" style={{ margin: 0, fontSize: 'var(--text-h2)' }}>
                今日六大類目標總帳
              </h2>
              <div className="tabular-nums" style={{ fontSize: 'var(--text-micro)', color: 'var(--text-muted)' }}>
                已記 {todayMealsCount} 餐
              </div>
            </div>
            <button
              type="button"
              className="pill-btn"
              style={{ minHeight: 34, padding: '0 10px', fontSize: 'var(--text-micro)' }}
              onClick={onOpenGoals}
            >
              <Target size={13} strokeWidth={1.5} />
              調整目標
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {rows.map((row) => {
              const gap = getGoalGapStatus(row.intake, row.target);
              const fillColor =
                gap.status === 'over'
                  ? 'var(--status-over-fg)'
                  : gap.status === 'met'
                    ? 'var(--status-met-fg)'
                    : row.color;
              return (
                <div key={row.key} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span
                        style={{
                          width: 8,
                          height: 8,
                          borderRadius: 9999,
                          backgroundColor: row.color,
                          flexShrink: 0,
                        }}
                      />
                      <span style={{ fontWeight: 600, fontSize: 'var(--text-caption)' }}>{row.label}</span>
                      {row.sub && (
                        <span className="tabular-nums" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                          ({row.sub})
                        </span>
                      )}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span className="tabular-nums" style={{ fontSize: 'var(--text-caption)', fontWeight: 600 }}>
                        {formatPortion(row.intake)} / {formatPortion(row.target)} 份
                      </span>
                      <span className={`gap-pill tabular-nums ${gap.status}`}>{gap.label}</span>
                    </div>
                  </div>
                  <div className="progress-track">
                    <div
                      className="progress-fill"
                      style={{ width: `${gap.pct}%`, backgroundColor: fillColor }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {totals.protein_powder > 0 && (
            <div className="tabular-nums" style={{ fontSize: 'var(--text-micro)', color: TAG_META_MAP.protein_powder.fg }}>
              高蛋白粉：{formatPortion(totals.protein_powder)} 份
            </div>
          )}

          {totals.otherItems.length > 0 && (
            <div style={{ fontSize: 'var(--text-micro)', color: 'var(--text-muted)' }}>
              未計入（其他）：{totals.otherItems.join('、')}
            </div>
          )}

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingTop: 8,
              borderTop: '1px solid var(--border-hairline)',
              fontSize: 'var(--text-caption)',
            }}
          >
            <span style={{ color: todayBehaviorDone ? 'var(--accent-primary)' : 'var(--text-secondary)', fontWeight: 500 }}>
              行為指標：{todayBehaviorDone ? '已完成' : '尚未記錄'}
            </span>
            <button type="button" className="status-jump-btn" onClick={onGoBehavior}>
              {todayBehaviorDone ? '查看行為' : '填寫行為'}
              <ArrowRight size={13} strokeWidth={1.5} />
            </button>
          </div>
        </section>

        {quickConverterCard}
      </div>
    );
  }

  // Mobile-First At-a-Glance 2x3 Vibrant Target Grid + Quick Converter Toggle
  return (
    <div className="mobile-ledger-bar">
      <section
        className="paper-card"
        style={{
          borderRadius: 14,
          marginLeft: 0,
          marginRight: 0,
          borderLeft: '1px solid var(--border-hairline)',
          borderRight: '1px solid var(--border-hairline)',
          boxShadow: 'var(--shadow-card)',
          padding: 12,
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
            <span className="serif-heading" style={{ fontWeight: 700, fontSize: 'var(--text-h3)' }}>
              今日目標進度
            </span>
            <span className="tabular-nums" style={{ fontSize: 'var(--text-micro)', color: 'var(--text-muted)' }}>
              已記 {todayMealsCount} 餐
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button
              type="button"
              className="pill-btn"
              style={{ minHeight: 34, padding: '0 9px', fontSize: 'var(--text-micro)' }}
              onClick={onOpenGoals}
            >
              <Target size={13} strokeWidth={1.5} />
              調整目標
            </button>
            <button
              type="button"
              className={`pill-btn ${mobileShowConverter ? 'active' : ''}`}
              style={{ minHeight: 34, padding: '0 9px', fontSize: 'var(--text-micro)' }}
              onClick={() => setMobileShowConverter((v) => !v)}
            >
              <Scale size={13} strokeWidth={1.5} />
              克數試算
              {mobileShowConverter ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
            </button>
          </div>
        </div>

        {/* 2x3 Target Progress Grid */}
        <div className="mobile-target-grid">
          {rows.map((row) => {
            const gap = getGoalGapStatus(row.intake, row.target);
            const fillColor =
              gap.status === 'over'
                ? 'var(--status-over-fg)'
                : gap.status === 'met'
                  ? 'var(--status-met-fg)'
                  : row.color;
            return (
              <div key={row.key} className="target-tile">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}>
                  <span style={{ fontSize: 'var(--text-micro)', fontWeight: 600, color: row.color }}>
                    {row.shortLabel}
                  </span>
                  <span className={`gap-pill tabular-nums ${gap.status}`}>{gap.label}</span>
                </div>
                <div className="tabular-nums" style={{ fontSize: 'var(--text-caption)', fontWeight: 700 }}>
                  {formatPortion(row.intake)}{' '}
                  <span style={{ fontWeight: 400, color: 'var(--text-muted)', fontSize: 'var(--text-micro)' }}>
                    / {formatPortion(row.target)} 份
                  </span>
                </div>
                <div className="progress-track">
                  <div
                    className="progress-fill"
                    style={{ width: `${gap.pct}%`, backgroundColor: fillColor }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {mobileShowConverter && <div style={{ marginTop: 4 }}>{quickConverterCard}</div>}
      </section>
    </div>
  );
};
