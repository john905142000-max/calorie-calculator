import React from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';

interface TourStep {
  title: string;
  body: string;
  target?: string;
}

export const TOUR_STEPS: TourStep[] = [
  {
    title: '歡迎來到熱量計算系統',
    body: '這是一本陪你與營養師對話的個人飲食手札。接下來 19 個小步驟，會帶你走過完整記錄流程，結束後示範資料會自動清除。',
  },
  {
    title: '飲食紀錄分頁',
    body: '每天拍下餐點或寫下吃了什麼，系統會幫你把六大類份數整理成清楚的圖片卡片。',
    target: 'tab-meals',
  },
  {
    title: '記一餐 vs 一次記好幾餐',
    body: '白天隨吃隨記可用「記一餐」；晚上想一次補記整天，可切換到「一次記好幾餐」。',
    target: 'mode-switch',
  },
  {
    title: '拍照、選相簿或純文字',
    body: '點擊拍照、從相簿選擇，或直接用文字記錄這餐。沒拍到照也沒關係，把吃的寫下來就好。',
    target: 'meal-entry-box',
  },
  {
    title: '選擇餐別與時間',
    body: '支援第一餐到第十餐，並可微調用餐日期與時間，點「現在」即可一鍵回到當前時間。',
  },
  {
    title: '簡單版與完整版切換',
    body: '簡單版只記「份數」，最適合剛開始；完整版可切換「份 / g / ml」並支援營養標示推算。',
  },
  {
    title: '食物名稱即時建議',
    body: '輸入食物名稱時，會即時比對 694 筆內建資料庫（342 筆 VIP 代換表＋352 筆外食圖鑑），點擊即可帶入。',
  },
  {
    title: '分類速查（694 筆資料庫）',
    body: '忘記份量或吃外食時，點「分類速查」就能依 20 家連鎖外食或六大類代換表快速查找。',
  },
  {
    title: '選擇分類標籤',
    body: '包含全穀雜糧、低/中/高脂肉、乳製品、蔬菜、水果、油脂、高蛋白粉與其他，同一道菜也能多選拆解。',
  },
  {
    title: '0.25 步進微調份數',
    body: '用 − / ＋ 按鈕以 0.25 份為單位微調，或直接點擊數字輸入。',
  },
  {
    title: '我的最愛餐點組合',
    body: '常吃的早餐或固定便當可以「存成最愛」，下次一鍵帶入所有食物與份數。',
  },
  {
    title: '完成並產生餐卡',
    body: '編輯完成後按下「完成並產生餐卡」，系統會即時繪製 1080px 精品飲食資訊卡。',
  },
  {
    title: '存到手機相簿',
    body: '點擊「存到手機相簿」即可將圖片下載保存，隨時回顧或整理。',
  },
  {
    title: '分享到 LINE 群組相簿',
    body: '點「分享」可直接透過手機分享面板傳送至 LINE 群組相簿或 IG 限動，與營養師同步進度。',
  },
  {
    title: '行為指標分頁',
    body: '睡前花 1 分鐘記錄喝水、高蛋白、運動、步數、睡眠、排便與保健品。',
    target: 'tab-behavior',
  },
  {
    title: '今日飲食自動加總',
    body: '行為指標頂部會自動彙總當天所有餐點的六大類份數，不必再自己手動相加。',
  },
  {
    title: '今天的心得引導',
    body: '不知道寫什麼時，點選下方的引導句型按鈕就能快速填入，讓營養師更了解你的狀態。',
  },
  {
    title: '歷史紀錄與本週總結圖',
    body: '在「歷史」分頁可以切換每週紀錄、修改或補存圖片，並一鍵產出「本週總結圖」。',
    target: 'tab-history',
  },
  {
    title: '準備好開始第一筆紀錄了！',
    body: '點擊「開始記錄」即可正式使用，示範資料已自動清除。祝你在熱量計算系統看見身體的節奏！',
  },
];

interface OnboardingTourProps {
  active: boolean;
  stepIndex: number; // 0..18
  onPrev: () => void;
  onNext: () => void;
  onFinish: () => void;
}

export const OnboardingTour: React.FC<OnboardingTourProps> = ({
  active,
  stepIndex,
  onPrev,
  onNext,
  onFinish,
}) => {
  if (!active) return null;
  const step = TOUR_STEPS[stepIndex] || TOUR_STEPS[0];
  const isLast = stepIndex === TOUR_STEPS.length - 1;

  return (
    <div className="tour-overlay" role="dialog" aria-modal="true" aria-label="操作引導教學">
      <div className="tour-card">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <span
            className="tabular-nums"
            style={{
              fontSize: 'var(--text-micro)',
              fontWeight: 600,
              color: '#F9F2E3',
              backgroundColor: 'rgba(196, 138, 44, 0.25)',
              border: '1px solid var(--accent-ochre)',
              padding: '2px 10px',
              borderRadius: 9999,
            }}
          >
            步驟 {stepIndex + 1} / {TOUR_STEPS.length}
          </span>
          <button
            type="button"
            onClick={onFinish}
            style={{
              background: 'transparent',
              border: 'none',
              color: '#DFD8CA',
              fontSize: 'var(--text-caption)',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              minHeight: 36,
            }}
          >
            跳過教學
            <X size={15} strokeWidth={1.5} />
          </button>
        </div>

        <div className="serif-heading" style={{ fontSize: 'var(--text-h2)', fontWeight: 700 }}>
          {step.title}
        </div>
        <div style={{ fontSize: 'var(--text-caption)', color: '#EAE4D8', lineHeight: 1.65 }}>
          {step.body}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 4 }}>
          <button
            type="button"
            onClick={onPrev}
            disabled={stepIndex === 0}
            style={{
              minHeight: 42,
              padding: '0 14px',
              borderRadius: 8,
              border: '1px solid #5C554C',
              backgroundColor: 'transparent',
              color: stepIndex === 0 ? '#8C8479' : '#FCFBF8',
              cursor: stepIndex === 0 ? 'not-allowed' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              fontSize: 'var(--text-caption)',
              fontWeight: 500,
            }}
          >
            <ChevronLeft size={16} strokeWidth={1.5} />
            上一步
          </button>

          <button
            type="button"
            onClick={isLast ? onFinish : onNext}
            style={{
              minHeight: 42,
              padding: '0 18px',
              borderRadius: 8,
              border: 'none',
              backgroundColor: 'var(--accent-primary)',
              color: '#FCFBF8',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 'var(--text-caption)',
              fontWeight: 600,
            }}
          >
            {isLast ? '開始記錄' : '下一步'}
            {!isLast && <ChevronRight size={16} strokeWidth={1.5} />}
          </button>
        </div>
      </div>
    </div>
  );
};
