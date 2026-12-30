import React, { useEffect, useState } from 'react';
import { Download, Edit3, Image as ImageIcon, Plus, X } from 'lucide-react';
import type { GeneratedCard } from '../types';
import { downloadDataUrl, shareCardImages } from '../utils/canvasCards';

interface CardPreviewModalProps {
  open: boolean;
  title: string;
  cards: GeneratedCard[];
  onClose: () => void;
  onEditBack?: () => void;
  onRecordAnother?: () => void;
}

export const CardPreviewModal: React.FC<CardPreviewModalProps> = ({
  open,
  title,
  cards,
  onClose,
  onEditBack,
  onRecordAnother,
}) => {
  const [activeIdx, setActiveIdx] = useState(0);
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    setActiveIdx(0);
    setFeedback('');
  }, [open, cards]);

  if (!open || cards.length === 0) return null;

  const activeCard = cards[activeIdx] || cards[0];
  const isMulti = cards.length > 1;

  const handleSaveToAlbum = async () => {
    const res = await shareCardImages(cards, title);
    if (res === 'shared') {
      setFeedback('已開啟分享面板，請點選「儲存影像」。');
    } else {
      setFeedback('已下載圖片；手機可長按上方圖片加入相簿。');
    }
  };

  const handleDownloadFiles = () => {
    for (const c of cards) {
      downloadDataUrl(c.dataUrl, c.filename);
    }
    setFeedback(isMulti ? `已下載全部 ${cards.length} 張圖卡。` : '已下載圖卡檔案。');
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={title}>
      <div className="modal-sheet">
        <div className="bottom-sheet-handle" />
        <div className="modal-header" style={{ flexShrink: 0 }}>
          <h2 className="serif-heading" style={{ margin: 0, fontSize: 'var(--text-h2)' }}>
            {title}
          </h2>
          <button type="button" className="icon-close-btn" onClick={onClose} aria-label="關閉預覽">
            <X size={18} strokeWidth={1.5} />
          </button>
        </div>

        {/* Scrollable Card Preview Area */}
        <div
          className="modal-preview-scroll"
          style={{
            flex: 1,
            minHeight: 0,
            overflowY: 'auto',
            WebkitOverflowScrolling: 'touch',
            padding: '12px 16px',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          {isMulti && (
            <div className="scroll-x-row" style={{ flexShrink: 0 }}>
              {cards.map((c, idx) => (
                <button
                  key={c.id}
                  type="button"
                  className={`chip-pill tabular-nums ${activeIdx === idx ? 'selected' : ''}`}
                  onClick={() => setActiveIdx(idx)}
                >
                  {c.label}
                </button>
              ))}
            </div>
          )}

          <div
            style={{
              flexShrink: 0,
              borderRadius: 12,
              border: '1px solid var(--border-hairline)',
              backgroundColor: 'var(--bg-canvas)',
            }}
          >
            <img
              src={activeCard.dataUrl}
              alt={`${title} ${activeCard.label}`}
              style={{
                width: '100%',
                height: 'auto',
                display: 'block',
                borderRadius: 12,
                WebkitTouchCallout: 'default',
                userSelect: 'auto',
              }}
            />
          </div>
        </div>

        {/* Compact Sticky Footer */}
        <div
          style={{
            flexShrink: 0,
            borderTop: '1px solid var(--border-hairline)',
            padding: '10px 16px calc(10px + env(safe-area-inset-bottom))',
            backgroundColor: 'var(--bg-surface)',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          {feedback && (
            <div
              style={{
                fontSize: 'var(--text-micro)',
                padding: '6px 10px',
                borderRadius: 8,
                backgroundColor: 'var(--accent-primary-soft)',
                color: 'var(--accent-primary)',
                textAlign: 'center',
              }}
            >
              {feedback}
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: 8 }}>
            <button type="button" className="btn-primary" onClick={handleSaveToAlbum}>
              <ImageIcon size={16} strokeWidth={1.5} />
              {isMulti ? `全部存至相簿 (${cards.length})` : '儲存至相簿'}
            </button>
            <button type="button" className="btn-secondary" onClick={handleDownloadFiles}>
              <Download size={15} strokeWidth={1.5} />
              下載檔案
            </button>
          </div>

          {(onEditBack || onRecordAnother) && (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              {onEditBack && (
                <button
                  type="button"
                  className="btn-ghost-link"
                  style={{ minHeight: 36, padding: '2px 8px' }}
                  onClick={onEditBack}
                >
                  <Edit3 size={14} strokeWidth={1.5} />
                  回去修改
                </button>
              )}
              {onRecordAnother && (
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ minHeight: 36, padding: '4px 12px' }}
                  onClick={onRecordAnother}
                >
                  <Plus size={14} strokeWidth={1.5} />
                  再記錄一筆
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
