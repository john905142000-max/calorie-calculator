import React, { useState } from 'react';
import { Download, Edit3, Plus, Share2, X } from 'lucide-react';
import { downloadDataUrl, shareCardImage } from '../utils/canvasCards';

interface CardPreviewModalProps {
  open: boolean;
  title: string;
  imageUrl: string | null;
  filename: string;
  onClose: () => void;
  onEditBack?: () => void;
  onRecordAnother?: () => void;
}

export const CardPreviewModal: React.FC<CardPreviewModalProps> = ({
  open,
  title,
  imageUrl,
  filename,
  onClose,
  onEditBack,
  onRecordAnother,
}) => {
  const [feedback, setFeedback] = useState('');

  if (!open || !imageUrl) return null;

  const handleDownload = () => {
    downloadDataUrl(imageUrl, filename);
    setFeedback('已儲存圖片至裝置下載資料夾。');
  };

  const handleShare = async () => {
    const shared = await shareCardImage(imageUrl, filename, title);
    setFeedback(shared ? '已開啟系統分享面板。' : '瀏覽器不支援直接分享檔案，已為您下載圖片。');
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={title}>
      <div className="modal-sheet">
        <div className="bottom-sheet-handle" />
        <div className="modal-header">
          <h2 className="serif-heading" style={{ margin: 0, fontSize: 'var(--text-h2)' }}>
            {title}
          </h2>
          <button type="button" className="icon-close-btn" onClick={onClose} aria-label="關閉預覽">
            <X size={18} strokeWidth={1.5} />
          </button>
        </div>

        <div className="modal-body">
          <div
            style={{
              borderRadius: 12,
              overflow: 'hidden',
              border: '1px solid var(--border-hairline)',
              backgroundColor: 'var(--bg-canvas)',
            }}
          >
            <img
              src={imageUrl}
              alt={title}
              style={{ width: '100%', height: 'auto', display: 'block' }}
            />
          </div>

          {feedback && (
            <div
              style={{
                fontSize: 'var(--text-caption)',
                padding: '8px 12px',
                borderRadius: 8,
                backgroundColor: 'var(--accent-secondary-soft)',
                color: 'var(--accent-secondary)',
              }}
            >
              {feedback}
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <button type="button" className="btn-primary" onClick={handleDownload}>
              <Download size={16} strokeWidth={1.5} />
              存到手機相簿
            </button>
            <button type="button" className="btn-secondary" onClick={handleShare}>
              <Share2 size={16} strokeWidth={1.5} />
              分享（LINE / IG）
            </button>
          </div>

          {(onEditBack || onRecordAnother) && (
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
              {onEditBack && (
                <button type="button" className="btn-ghost-link" onClick={onEditBack}>
                  <Edit3 size={15} strokeWidth={1.5} />
                  回去修改
                </button>
              )}
              {onRecordAnother && (
                <button type="button" className="btn-secondary" onClick={onRecordAnother}>
                  <Plus size={15} strokeWidth={1.5} />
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
