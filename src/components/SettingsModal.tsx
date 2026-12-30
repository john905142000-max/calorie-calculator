import React, { useRef, useState } from 'react';
import { Download, Target, Upload, X } from 'lucide-react';
import type { CycleTrackingConfig, UILevel } from '../types';
import { createBackupPayload, mergeBackupPayload, type BackupPayload } from '../utils/storage';
import { NumericInput } from './NumericInput';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  uiLevel: UILevel;
  onChangeUiLevel: (level: UILevel) => void;
  cycleConfig: CycleTrackingConfig;
  onChangeCycleConfig: (cfg: CycleTrackingConfig) => void;
  onOpenGoals: () => void;
  onDataRestored: () => Promise<void>;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  onClose,
  uiLevel,
  onChangeUiLevel,
  cycleConfig,
  onChangeCycleConfig,
  onOpenGoals,
  onDataRestored,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [backupMsg, setBackupMsg] = useState<string>('');

  if (!open) return null;

  const handleExportBackup = async () => {
    try {
      const payload = await createBackupPayload();
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `calorie-system-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setBackupMsg(
        `已匯出備份檔（包含 ${payload.meals.length} 筆飲食、${payload.behaviors.length} 筆行為紀錄）。`
      );
    } catch {
      setBackupMsg('匯出失敗，請稍後再試。');
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as BackupPayload;
      if (!parsed || typeof parsed !== 'object' || (!Array.isArray(parsed.meals) && !Array.isArray(parsed.behaviors))) {
        setBackupMsg('檔案格式不符，請選擇熱量計算系統匯出的 JSON 備份檔。');
        return;
      }
      const { addedMeals, addedBehaviors } = await mergeBackupPayload(parsed);
      await onDataRestored();
      setBackupMsg(`還原完成：新增 ${addedMeals} 筆飲食、${addedBehaviors} 筆行為紀錄（既有紀錄未受覆蓋）。`);
    } catch {
      setBackupMsg('讀取備份檔失敗，請確認檔案為有效 JSON。');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="設定">
      <div className="modal-sheet">
        <div className="bottom-sheet-handle" />
        <div className="modal-header">
          <h2 className="serif-heading" style={{ margin: 0, fontSize: 'var(--text-h2)' }}>
            個人設定
          </h2>
          <button type="button" className="icon-close-btn" onClick={onClose} aria-label="關閉設定">
            <X size={18} strokeWidth={1.5} />
          </button>
        </div>

        <div className="modal-body">
          {/* Daily Goals Shortcut */}
          <section className="paper-card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <div>
              <div style={{ fontWeight: 600, fontSize: 'var(--text-h3)' }}>每日六大類目標</div>
              <div style={{ fontSize: 'var(--text-micro)', color: 'var(--text-secondary)' }}>
                設定每日目標份數與熱量預設組合
              </div>
            </div>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                onClose();
                onOpenGoals();
              }}
            >
              <Target size={15} strokeWidth={1.5} />
              調整目標
            </button>
          </section>
          {/* UI Level */}
          <section className="paper-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ fontWeight: 600, fontSize: 'var(--text-h3)' }}>記錄版本</div>
            <div style={{ fontSize: 'var(--text-caption)', color: 'var(--text-secondary)' }}>
              兩者共用同一份底層紀錄，可隨時切換。剛開始建議先用簡單版，熟悉後再切換完整版。
            </div>
            <div className="segmented-control">
              <button
                type="button"
                className={`segmented-btn ${uiLevel === 'simple' ? 'active' : ''}`}
                onClick={() => onChangeUiLevel('simple')}
              >
                簡單版（只記份數）
              </button>
              <button
                type="button"
                className={`segmented-btn ${uiLevel === 'full' ? 'active' : ''}`}
                onClick={() => onChangeUiLevel('full')}
              >
                完整版（份 / g / 營養推算）
              </button>
            </div>
          </section>

          {/* Cycle Tracking */}
          <section className="paper-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ fontWeight: 600, fontSize: 'var(--text-h3)' }}>生理期紀錄</div>
            <div style={{ fontSize: 'var(--text-caption)', color: 'var(--text-secondary)' }}>
              開啟後可在行為指標卡頂部顯示週期階段推估；關閉時仍保留歷史資料，僅不再印於卡片上。
            </div>
            <div className="segmented-control">
              <button
                type="button"
                className={`segmented-btn ${!cycleConfig.enabled ? 'active' : ''}`}
                onClick={() => onChangeCycleConfig({ ...cycleConfig, enabled: false })}
              >
                不記錄
              </button>
              <button
                type="button"
                className={`segmented-btn ${cycleConfig.enabled ? 'active' : ''}`}
                onClick={() => onChangeCycleConfig({ ...cycleConfig, enabled: true })}
              >
                記錄生理期
              </button>
            </div>

            {cycleConfig.enabled && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 4 }}>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 'var(--text-caption)' }}>
                  <span style={{ color: 'var(--text-secondary)' }}>最近一次經期開始日</span>
                  <input
                    type="date"
                    className="field-input tabular-nums"
                    value={cycleConfig.lastPeriodStart}
                    onChange={(e) =>
                      onChangeCycleConfig({ ...cycleConfig, lastPeriodStart: e.target.value })
                    }
                  />
                </label>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 'var(--text-caption)' }}>
                  <span style={{ color: 'var(--text-secondary)' }}>平均週期（天）</span>
                  <NumericInput
                    allowDecimal={false}
                    min={20}
                    max={45}
                    className="field-input tabular-nums"
                    value={cycleConfig.cycleLength}
                    onChange={(num) =>
                      onChangeCycleConfig({
                        ...cycleConfig,
                        cycleLength: num,
                      })
                    }
                  />
                </label>
              </div>
            )}
          </section>

          {/* Backup & Restore */}
          <section className="paper-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ fontWeight: 600, fontSize: 'var(--text-h3)' }}>備份與還原</div>
            <div style={{ fontSize: 'var(--text-caption)', color: 'var(--text-secondary)' }}>
              所有資料皆安全儲存於本機瀏覽器。換手機或清理瀏覽器前，可先匯出 JSON 備份；還原時採合併匯入，不會覆蓋既有紀錄。
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <button type="button" className="btn-secondary" onClick={handleExportBackup}>
                <Download size={16} strokeWidth={1.5} />
                備份到手機
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload size={16} strokeWidth={1.5} />
                從備份還原
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                style={{ display: 'none' }}
                onChange={handleImportFile}
              />
            </div>
            {backupMsg && (
              <div
                style={{
                  fontSize: 'var(--text-caption)',
                  padding: '8px 10px',
                  borderRadius: 8,
                  backgroundColor: 'var(--accent-secondary-soft)',
                  color: 'var(--accent-secondary)',
                }}
              >
                {backupMsg}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
