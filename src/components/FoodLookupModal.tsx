import React, { useMemo, useState } from 'react';
import { BookOpen, ChevronDown, ChevronUp, Search, Utensils, X } from 'lucide-react';
import { diningItems, diningStores, TOTAL_DB_ITEMS, vipItems, vipPages } from '../data/db';
import { TAG_META_MAP, type DiningFoodItem, type VipFoodItem } from '../types';
import { formatPortion, mapDiningToTags, mapVipToTag, parseVipWeight, computeGramConversion, getDefaultRefWeightForTag } from '../utils/calculations';

interface FoodLookupModalProps {
  open: boolean;
  targetIndex: number;
  onClose: () => void;
  onSelectDining: (item: DiningFoodItem) => void;
  onSelectVip: (item: VipFoodItem, customGrams?: number) => void;
}

const VIP_GROUPS = [
  '全穀雜糧類',
  '豆魚蛋肉類',
  '乳品類',
  '蔬菜類',
  '水果類',
  '油脂與堅果種子類',
] as const;

export const FoodLookupModal: React.FC<FoodLookupModalProps> = ({
  open,
  targetIndex,
  onClose,
  onSelectDining,
  onSelectVip,
}) => {
  const [mode, setMode] = useState<'dining' | 'vip'>('dining');
  const [query, setQuery] = useState('');
  const [selectedStoreId, setSelectedStoreId] = useState<string>('ALL');
  const [selectedVipGroup, setSelectedVipGroup] = useState<string>('全穀雜糧類');
  const [showConcepts, setShowConcepts] = useState(false);
  const [pendingVip, setPendingVip] = useState<VipFoodItem | null>(null);
  const [pendingGrams, setPendingGrams] = useState<string>('');

  const filteredDining = useMemo(() => {
    const q = query.trim().toLowerCase();
    return diningItems.filter((item) => {
      if (selectedStoreId !== 'ALL' && item.store_id !== selectedStoreId) return false;
      if (!q) return true;
      return (
        (item.name ?? '').toLowerCase().includes(q) ||
        (item.store ?? '').toLowerCase().includes(q) ||
        (item.category ?? '').toLowerCase().includes(q)
      );
    });
  }, [query, selectedStoreId]);

  const groupedVip = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = vipItems.filter((item) => {
      if (item.food_group === '概念說明') return false;
      if (!q && item.food_group !== selectedVipGroup) return false;
      if (!q) return true;
      return (
        (item.name ?? '').toLowerCase().includes(q) ||
        (item.sub_group ?? '').toLowerCase().includes(q) ||
        (item.food_group ?? '').toLowerCase().includes(q)
      );
    });
    const map = new Map<string, VipFoodItem[]>();
    for (const item of list) {
      const sg = item.sub_group || item.food_group || '其他';
      const key = q ? `${item.food_group || ''} · ${sg}` : sg;
      const arr = map.get(key) || [];
      arr.push(item);
      map.set(key, arr);
    }
    return Array.from(map.entries());
  }, [query, selectedVipGroup]);

  const conceptPages = useMemo(
    () => vipPages.filter((p) => p.food_group === '概念說明'),
    []
  );

  if (!open) return null;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="食物分類速查">
      <div className="modal-sheet" style={{ maxHeight: '88dvh' }}>
        <div className="bottom-sheet-handle" />
        <div className="modal-header">
          <div>
            <h2 className="serif-heading" style={{ margin: 0, fontSize: 'var(--text-h2)' }}>
              食物分類速查（{TOTAL_DB_ITEMS} 筆）
            </h2>
            <div style={{ fontSize: 'var(--text-micro)', color: 'var(--text-secondary)' }}>
              點擊任一項目即可帶入：第 {targetIndex + 1} 個食物
            </div>
          </div>
          <button type="button" className="icon-close-btn" onClick={onClose} aria-label="關閉速查">
            <X size={18} strokeWidth={1.5} />
          </button>
        </div>

        <div className="modal-body" style={{ paddingTop: 12 }}>
          {/* Search Bar */}
          <div style={{ position: 'relative' }}>
            <Search
              size={16}
              strokeWidth={1.5}
              style={{
                position: 'absolute',
                left: 12,
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-muted)',
              }}
            />
            <input
              type="text"
              className="field-input"
              style={{ paddingLeft: 36 }}
              placeholder="搜尋食物、店名或分類（如：水餃、地瓜、雞胸）"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          {/* Dual Mode Switch */}
          <div className="segmented-control">
            <button
              type="button"
              className={`segmented-btn ${mode === 'dining' ? 'active' : ''}`}
              onClick={() => setMode('dining')}
            >
              <Utensils size={14} strokeWidth={1.5} style={{ marginRight: 4, verticalAlign: '-2px' }} />
              外食圖鑑 ({diningItems.length} 筆)
            </button>
            <button
              type="button"
              className={`segmented-btn ${mode === 'vip' ? 'active' : ''}`}
              onClick={() => setMode('vip')}
            >
              <BookOpen size={14} strokeWidth={1.5} style={{ marginRight: 4, verticalAlign: '-2px' }} />
              VIP 代換表 ({vipItems.length} 筆)
            </button>
          </div>

          {mode === 'dining' ? (
            <>
              {/* 20 Store Pills */}
              <div className="scroll-x-row">
                <button
                  type="button"
                  className={`chip-pill ${selectedStoreId === 'ALL' ? 'selected' : ''}`}
                  onClick={() => setSelectedStoreId('ALL')}
                >
                  全部 ({diningItems.length})
                </button>
                {diningStores.map((st) => (
                  <button
                    key={st.store_id}
                    type="button"
                    className={`chip-pill ${selectedStoreId === st.store_id ? 'selected' : ''}`}
                    onClick={() => setSelectedStoreId(st.store_id)}
                  >
                    {st.store} ({st.item_count})
                  </button>
                ))}
              </div>

              {/* Dining Items List */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {filteredDining.length === 0 ? (
                  <div
                    className="paper-card"
                    style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: 'var(--text-caption)' }}
                  >
                    找不到符合「{query}」的外食品項，試試切換至 VIP 代換表或改用營養成分推算。
                  </div>
                ) : (
                  filteredDining.slice(0, 120).map((item) => {
                    const { tags, tagPortions } = mapDiningToTags(item);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          onSelectDining(item);
                          onClose();
                        }}
                        className="paper-card"
                        style={{
                          textAlign: 'left',
                          cursor: 'pointer',
                          padding: 12,
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 6,
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                          <span style={{ fontSize: 'var(--text-micro)', color: 'var(--text-muted)' }}>
                            {item.store} ・ {item.category}
                          </span>
                          <span
                            className="tabular-nums"
                            style={{ fontSize: 'var(--text-micro)', color: 'var(--text-secondary)', fontWeight: 600 }}
                          >
                            {item.kcal} kcal
                          </span>
                        </div>
                        <div style={{ fontWeight: 600, fontSize: 'var(--text-h3)', color: 'var(--text-primary)' }}>
                          {item.name}
                        </div>
                        <div
                          className="tabular-nums"
                          style={{ fontSize: 'var(--text-micro)', color: 'var(--text-secondary)' }}
                        >
                          醣 {item.macros.carbs_g}g · 蛋 {item.macros.protein_g}g · 脂 {item.macros.fat_g}g
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                          {tags.map((t) => {
                            const meta = TAG_META_MAP[t];
                            return (
                              <span
                                key={t}
                                className="tabular-nums"
                                style={{
                                  fontSize: 'var(--text-micro)',
                                  fontWeight: 600,
                                  padding: '2px 8px',
                                  borderRadius: 9999,
                                  color: meta.fg,
                                  backgroundColor: meta.bg,
                                  border: `1px solid ${meta.bd}`,
                                }}
                              >
                                {meta.shortLabel} {formatPortion(tagPortions[t] ?? 0)}
                              </span>
                            );
                          })}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </>
          ) : (
            <>
              {/* Collapsible Weighing Concepts */}
              <div className="paper-card" style={{ padding: 10 }}>
                <button
                  type="button"
                  onClick={() => setShowConcepts((v) => !v)}
                  style={{
                    width: '100%',
                    border: 'none',
                    background: 'transparent',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    cursor: 'pointer',
                    color: 'var(--text-primary)',
                    fontWeight: 600,
                    fontSize: 'var(--text-caption)',
                    minHeight: 34,
                  }}
                >
                  <span>秤重與「營養師一份」概念說明</span>
                  {showConcepts ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </button>
                {showConcepts && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
                    {conceptPages.map((p) => (
                      <div
                        key={p.page}
                        style={{
                          padding: 10,
                          borderRadius: 8,
                          backgroundColor: 'var(--bg-inset)',
                          fontSize: 'var(--text-micro)',
                        }}
                      >
                        <div style={{ fontWeight: 600, marginBottom: 4 }}>
                          p.{p.page} {p.title}
                        </div>
                        <div style={{ color: 'var(--text-secondary)' }}>{p.summary}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* 6 Food Group Tabs */}
              {!query.trim() && (
                <div className="scroll-x-row">
                  {VIP_GROUPS.map((grp) => (
                    <button
                      key={grp}
                      type="button"
                      className={`chip-pill ${selectedVipGroup === grp ? 'selected' : ''}`}
                      onClick={() => setSelectedVipGroup(grp)}
                    >
                      {grp.replace('類', '')}
                    </button>
                  ))}
                </div>
              )}

              {/* Grouped VIP Items */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {groupedVip.length === 0 ? (
                  <div
                    className="paper-card"
                    style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: 'var(--text-caption)' }}
                  >
                    找不到符合「{query}」的代換表項目。
                  </div>
                ) : (
                  groupedVip.map(([subGroup, items]) => (
                    <div key={subGroup} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      <div
                        style={{
                          fontSize: 'var(--text-caption)',
                          fontWeight: 600,
                          color: 'var(--text-secondary)',
                          paddingLeft: 4,
                        }}
                      >
                        {subGroup}（{items.length}）
                      </div>
                      {items.map((item) => {
                        const isPending = pendingVip?.id === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              setPendingVip(item);
                              const parsed = parseVipWeight(item.weight_g);
                              const fallback = getDefaultRefWeightForTag(mapVipToTag(item));
                              setPendingGrams(String(parsed.refWeight ?? fallback.weight));
                            }}
                            className="paper-card"
                            style={{
                              padding: '10px 12px',
                              textAlign: 'left',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: 10,
                              borderColor: isPending ? 'var(--accent-primary)' : undefined,
                              backgroundColor: isPending ? 'var(--accent-primary-soft)' : undefined,
                            }}
                          >
                            <div style={{ minWidth: 0 }}>
                              <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{item.name}</div>
                              {(item.household_measure || item.note) && (
                                <div style={{ fontSize: 'var(--text-micro)', color: 'var(--text-muted)' }}>
                                  {[item.household_measure, item.note].filter(Boolean).join(' · ')}
                                </div>
                              )}
                            </div>
                            <div
                              className="tabular-nums"
                              style={{
                                flexShrink: 0,
                                fontSize: 'var(--text-caption)',
                                fontWeight: 600,
                                color: 'var(--accent-primary)',
                                backgroundColor: 'var(--bg-surface)',
                                border: '1px solid var(--border-hairline)',
                                padding: '4px 10px',
                                borderRadius: 9999,
                              }}
                            >
                              {item.weight_g !== null ? `1 份 = ${item.weight_g}${item.unit || 'g'}` : item.household_measure || '1 份'}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  ))
                )}
              </div>
            </>
          )}
        </div>

        {/* VIP Quick Gram Conversion Footer */}
        {mode === 'vip' && pendingVip && (() => {
          const parsed = parseVipWeight(pendingVip.weight_g);
          const fallback = getDefaultRefWeightForTag(mapVipToTag(pendingVip));
          const rw = parsed.refWeight ?? fallback.weight;
          const unitLabel = pendingVip.unit === 'ml' ? 'ml' : 'g';
          const gramsNum = Math.max(0, Number(pendingGrams) || 0);
          const conv = computeGramConversion(gramsNum, rw);
          return (
            <div
              style={{
                padding: '12px 16px',
                borderTop: '1px solid var(--border-hairline)',
                backgroundColor: 'var(--bg-elevated)',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 'var(--text-caption)' }}>
                <strong>已選：{pendingVip.name}</strong>
                <span className="tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  基準 {rw}{unitLabel}/份
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step={5}
                  className="field-input tabular-nums"
                  style={{ width: 96, minHeight: 38 }}
                  value={pendingGrams}
                  onChange={(e) => setPendingGrams(e.target.value)}
                />
                <span style={{ fontSize: 'var(--text-caption)' }}>{unitLabel}</span>
                {conv && (
                  <span className="tabular-nums" style={{ fontSize: 'var(--text-caption)', color: 'var(--accent-secondary)', fontWeight: 600 }}>
                    ≈ {conv.rounded.toFixed(2)} 份
                  </span>
                )}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    onSelectVip(pendingVip);
                    setPendingVip(null);
                    onClose();
                  }}
                >
                  以 1 份帶入
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => {
                    onSelectVip(pendingVip, gramsNum);
                    setPendingVip(null);
                    onClose();
                  }}
                >
                  以 {gramsNum}{unitLabel} 帶入
                </button>
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
};
