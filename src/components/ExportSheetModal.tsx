import React, { useState } from 'react';
import {
  canUseWebShareFiles,
  downloadPngUrl,
  ExportResult,
  sharePngFile,
} from '../engine/export';

interface ExportSheetModalProps {
  result: ExportResult;
  isTransparent: boolean;
  onClose: () => void;
}

export const ExportSheetModal: React.FC<ExportSheetModalProps> = ({
  result,
  isTransparent,
  onClose,
}) => {
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const shareSupported = canUseWebShareFiles(result.blob, result.filename);

  const handleShare = async () => {
    try {
      const outcome = await sharePngFile(result.blob, result.filename);
      if (outcome === 'shared') {
        setStatusMessage('공유 시트에서 저장/전송을 완료했습니다.');
      } else if (outcome === 'unsupported') {
        setStatusMessage('이 브라우저에서는 공유 시트를 지원하지 않아 파일 다운로드를 이용해주세요.');
      }
    } catch {
      setStatusMessage('공유 중 오류가 발생했습니다. 아래 다운로드 또는 이미지 길게 누르기를 이용하세요.');
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>{isTransparent ? '투명 오버레이 PNG' : '합성 썸네일 PNG'}</h2>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            닫기
          </button>
        </div>

        <div className="modal-body export-modal-body">
          <div className={`export-preview-box ${isTransparent ? 'checkerboard' : ''}`}>
            <img src={result.url} alt={result.filename} />
          </div>

          <p className="export-meta">
            {result.filename} · {result.width}×{result.height}px · PNG (Alpha 유지)
          </p>

          <div className="export-actions">
            {shareSupported && (
              <button type="button" className="btn btn-primary" onClick={handleShare}>
                iOS 공유 시트 / 사진 저장
              </button>
            )}
            <button
              type="button"
              className={shareSupported ? 'btn btn-secondary' : 'btn btn-primary'}
              onClick={() => downloadPngUrl(result.url, result.filename)}
            >
              파일 다운로드
            </button>
          </div>

          {statusMessage && <p className="hint-text">{statusMessage}</p>}

          <p className="hint-text">
            iPhone Safari에서는 공유 시트의 &ldquo;이미지 저장&rdquo; 또는 미리보기 이미지를 길게 눌러 사진 앱에 저장한 뒤, VLLO에서 PIP로 불러올 수 있습니다.
          </p>
        </div>
      </div>
    </div>
  );
};
