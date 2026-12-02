import React, { useState } from 'react';
import { RotateCcw, X } from 'lucide-react';

interface HelpModalProps {
  open: boolean;
  onClose: () => void;
  onRestartTour: () => void;
}

export const HelpModal: React.FC<HelpModalProps> = ({ open, onClose, onRestartTour }) => {
  const [roleTab, setRoleTab] = useState<'student' | 'coach'>('student');

  if (!open) return null;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="使用說明">
      <div className="modal-sheet">
        <div className="bottom-sheet-handle" />
        <div className="modal-header">
          <h2 className="serif-heading" style={{ margin: 0, fontSize: 'var(--text-h2)' }}>
            使用說明與計算規則
          </h2>
          <button type="button" className="icon-close-btn" onClick={onClose} aria-label="關閉說明">
            <X size={18} strokeWidth={1.5} />
          </button>
        </div>

        <div className="modal-body">
          <button
            type="button"
            className="btn-secondary"
            style={{ width: '100%' }}
            onClick={() => {
              onClose();
              onRestartTour();
            }}
          >
            <RotateCcw size={16} strokeWidth={1.5} />
            重看操作教學（19 步引導）
          </button>

          <div className="segmented-control">
            <button
              type="button"
              className={`segmented-btn ${roleTab === 'student' ? 'active' : ''}`}
              onClick={() => setRoleTab('student')}
            >
              我是學生
            </button>
            <button
              type="button"
              className={`segmented-btn ${roleTab === 'coach' ? 'active' : ''}`}
              onClick={() => setRoleTab('coach')}
            >
              我是營養師
            </button>
          </div>

          {roleTab === 'student' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, fontSize: 'var(--text-body)' }}>
              <div className="paper-card">
                <div style={{ fontWeight: 600, marginBottom: 4 }}>先記錄，再微調</div>
                <div style={{ fontSize: 'var(--text-caption)', color: 'var(--text-secondary)' }}>
                  記不準沒關係！這個工具是幫你把每天吃的食物與生活狀態記下來跟營養師討論，不是考試。抓個大概送出後，隨時都能回來修改。
                </div>
              </div>

              <div className="paper-card">
                <div style={{ fontWeight: 600, marginBottom: 4 }}>份數怎麼來？</div>
                <div style={{ fontSize: 'var(--text-caption)', color: 'var(--text-secondary)' }}>
                  外食或市售包裝的「一份」大小不固定，營養師的「一份」則是固定營養標準。你可以直接用「分類速查」搜尋 342 筆 VIP 食物代換表或 352 筆連鎖外食圖鑑，點擊即可一鍵帶入份數。
                </div>
              </div>

              <div className="paper-card">
                <div style={{ fontWeight: 600, marginBottom: 4 }}>克數（g / ml）換算與「未換算」</div>
                <div style={{ fontSize: 'var(--text-caption)', color: 'var(--text-secondary)' }}>
                  切換到「完整版」後可輸入克數或毫升數。若食物名稱命中 VIP 代換表，系統會自動依「實際重量 ÷ 每份標準重量」換算成 0.25 步進的份數；若查無對應標準重，會標註為「未換算」，方便營養師後續協助判讀。
                </div>
              </div>

              <div className="paper-card">
                <div style={{ fontWeight: 600, marginBottom: 4 }}>「其他（未計入份數）」</div>
                <div style={{ fontSize: 'var(--text-caption)', color: 'var(--text-secondary)' }}>
                  無糖茶、黑咖啡、微量調味料等可標記為「其他」，會顯示於餐點明細中但不會計入六大類合計。
                </div>
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, fontSize: 'var(--text-body)' }}>
              <div className="paper-card">
                <div style={{ fontWeight: 600, marginBottom: 4 }}>卡片底部來源標記</div>
                <div style={{ fontSize: 'var(--text-caption)', color: 'var(--text-secondary)' }}>
                  每張餐卡頁尾皆標示資料來源，便於判讀可信度：
                  <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                    <li><strong>代換表</strong>：命中 VIP 食物代換表（342 筆）自動換算或帶入。</li>
                    <li><strong>外食圖鑑</strong>：來自 20 家外食圖鑑（352 筆）營養師拆解份數。</li>
                    <li><strong>營養推算</strong>：依包裝營養標示（醣 / 蛋 / 脂）反推。</li>
                    <li><strong>手動記錄</strong>：學員自行估計輸入。</li>
                  </ul>
                </div>
              </div>

              <div className="paper-card">
                <div style={{ fontWeight: 600, marginBottom: 4 }}>進位與扣除推算規則</div>
                <div style={{ fontSize: 'var(--text-caption)', color: 'var(--text-secondary)' }}>
                  <ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>
                    <li>進位函數 <code className="tabular-nums">Ia(n)</code>：先四捨五入至小數第 1 位，再進位至最接近的 <code className="tabular-nums">0.25</code> 格（顯示門檻為 <code className="tabular-nums">0.15</code> 份）。</li>
                    <li>全穀雜糧每份預扣蛋白質 <code className="tabular-nums">2g</code> 與脂肪 <code className="tabular-nums">0.5g</code>；豆魚蛋肉依每份含脂量區分低脂（≤3g）、中脂（≤5g）、高脂（&gt;5g），混合類扣除自帶脂肪後餘額 <code className="tabular-nums">÷ 5</code> 計為油脂。</li>
                  </ul>
                </div>
              </div>

              <div className="paper-card">
                <div style={{ fontWeight: 600, marginBottom: 4 }}>行為指標與生理期標記</div>
                <div style={{ fontSize: 'var(--text-caption)', color: 'var(--text-secondary)' }}>
                  行為卡頂部自動彙整當日所有餐次的六大類總量；若學員開啟生理期紀錄，會依經期起始日與週期長度自動推估濾泡期、排卵期或黃體期，輔助判讀體重波動與食慾變化。
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
