import React, { useEffect, useState } from 'react';
import { Target, X } from 'lucide-react';
import {
  DAILY_GOAL_PRESETS,
  TAG_META_MAP,
  type DailyGoals,
} from '../types';

interface DailyGoalsModalProps {
  open: boolean;
  goals: DailyGoals;
  onClose: () => void;
  onSave: (goals: DailyGoals) => void;
}

const GOAL_FIELDS: Array<{
  key: keyof DailyGoals;
  label: string;
  color: string;
  bg: string;
}> = [
  { key: 'grains', label: '全穀雜糧', color: TAG_META_MAP.grains.fg, bg: TAG_META_MAP.grains.bg },
  { key: 'protein', label: '豆魚蛋肉', color: TAG_META_MAP.protein_mid.fg, bg: TAG_META_MAP.protein_mid.bg },
  { key: 'dairy', label: '乳品類', color: TAG_META_MAP.dairy.fg, bg: TAG_META_MAP.dairy.bg },
  { key: 'vegetables', label: '蔬菜類', color: TAG_META_MAP.vegetables.fg, bg: TAG_META_MAP.vegetables.bg },
  { key: 'fruits', label: '水果類', color: TAG_META_MAP.fruits.fg, bg: TAG_META_MAP.fruits.bg },
  { key: 'fats', label: '油脂與堅果', color: TAG_META_MAP.fats.fg, bg: TAG_META_MAP.fats.bg },
];

export const DailyGoalsModal: React.FC<DailyGoalsModalProps> = ({
  open,
  goals,
  onClose,
  onSave,
}) => {
  const [draft, setDraft] = useState<DailyGoals>(goals);

  useEffect(() => {
    if (open) setDraft(goals);
  }, [open, goals]);

  if (!open) return null;

  const stepGoal = (key: keyof DailyGoals, delta: number) => {
    setDraft((prev) => ({
      ...prev,
      [key]: Math.max(0, Math.round((prev[key] + delta) * 100) / 100),
    }));
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="設定每日六大類目標">
      <div className="modal-sheet">
        <div className="bottom-sheet-handle" />
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Target size={18} strokeWidth={1.5} style={{ color: 'var(--accent-primary)' }} />
            <h2 className="serif-heading" style={{ margin: 0, fontSize: 'var(--text-h2)' }}>
              每日六大類目標份數
            </h2>
          </div>
          <button type="button" className="icon-close-btn" onClick={onClose} aria-label="關閉目標設定">
            <X size={18} strokeWidth={1.5} />
          </button>
        </div>

        <div className="modal-body">
          <div style={{ fontSize: 'var(--text-caption)', color: 'var(--text-secondary)' }}>
            依營養師建議設定每日目標，或直接套用下方國健署參考熱量組合：
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            {DAILY_GOAL_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className="btn-secondary"
                style={{ justifyContent: 'flex-start', padding: '8px 12px', fontSize: 'var(--text-micro)' }}
                onClick={() => setDraft({ ...preset.goals })}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {GOAL_FIELDS.map((f) => (
              <div
                key={f.key}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  padding: '8px 12px',
                  borderRadius: 10,
                  backgroundColor: 'var(--bg-inset)',
                  border: '1px solid var(--border-hairline)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: 9999,
                      backgroundColor: f.color,
                      flexShrink: 0,
                    }}
                  />
                  <span style={{ fontWeight: 600, fontSize: 'var(--text-caption)' }}>{f.label}</span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <div className="stepper">
                    <button
                      type="button"
                      className="stepper-btn"
                      onClick={() => stepGoal(f.key, -0.5)}
                      aria-label={`減少${f.label}目標`}
                    >
                      −
                    </button>
                    <input
                      type="number"
                      inputMode="decimal"
                      step={0.25}
                      min={0}
                      className="stepper-input tabular-nums"
                      value={draft[f.key]}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          [f.key]: Math.max(0, Number(e.target.value) || 0),
                        }))
                      }
                    />
                    <button
                      type="button"
                      className="stepper-btn"
                      onClick={() => stepGoal(f.key, 0.5)}
                      aria-label={`增加${f.label}目標`}
                    >
                      ＋
                    </button>
                  </div>
                  <span style={{ fontSize: 'var(--text-micro)', color: 'var(--text-secondary)' }}>份</span>
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              onSave(draft);
              onClose();
            }}
          >
            儲存每日目標
          </button>
        </div>
      </div>
    </div>
  );
};
