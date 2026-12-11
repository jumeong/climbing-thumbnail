import React from 'react';
import { getCanvasDimensions } from '../engine/dimensions';
import { AspectRatio, ResolutionPreset } from '../types/overlay';

interface PreviewToolbarProps {
  aspectRatio: AspectRatio;
  resolution: ResolutionPreset;
  hasMedia: boolean;
  showBackground: boolean;
  showSafeArea: boolean;
  onToggleBackground: () => void;
  onToggleSafeArea: () => void;
}

export const PowerPreviewToolbar: React.FC<PreviewToolbarProps> = ({
  aspectRatio,
  resolution,
  hasMedia,
  showBackground,
  showSafeArea,
  onToggleBackground,
  onToggleSafeArea,
}) => {
  const dims = getCanvasDimensions(aspectRatio, resolution);

  return (
    <div className="preview-toolbar">
      <span className="preview-dims">
        {aspectRatio} · {dims.width}×{dims.height} ({resolution === '4k' ? '4K' : '기본'})
      </span>

      <div className="preview-toolbar-btns">
        {hasMedia && (
          <button
            type="button"
            className={`chip-toggle ${!showBackground ? 'active' : ''}`}
            onClick={onToggleBackground}
          >
            {showBackground ? '오버레이만 보기' : '배경 함께 보기'}
          </button>
        )}
        <button
          type="button"
          className={`chip-toggle ${showSafeArea ? 'active' : ''}`}
          onClick={onToggleSafeArea}
        >
          안전 영역
        </button>
      </div>
    </div>
  );
};
