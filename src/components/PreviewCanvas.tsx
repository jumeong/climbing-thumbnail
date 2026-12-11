import React, { useEffect, useRef } from 'react';
import { getCanvasDimensions } from '../engine/dimensions';
import { BackgroundSource, renderOverlayScene } from '../engine/renderer';
import {
  AspectRatio,
  BackgroundTransform,
  DraggableLayerId,
  LayerBounds,
  OverlayContent,
  OverlayLayers,
} from '../types/overlay';

interface PreviewCanvasProps {
  aspectRatio: AspectRatio;
  layers: OverlayLayers;
  content: OverlayContent;
  background: BackgroundSource;
  backgroundTransform: BackgroundTransform;
  includeBackground: boolean;
  showSafeArea: boolean;
  isEditMode: boolean;
  selectedLayerId: DraggableLayerId | null;
  frameVersion: number;
  onSelectLayer: (id: DraggableLayerId | null) => void;
  onMoveLayer: (id: DraggableLayerId, x: number, y: number) => void;
}

export const PreviewCanvas: React.FC<PreviewCanvasProps> = ({
  aspectRatio,
  layers,
  content,
  background,
  backgroundTransform,
  includeBackground,
  showSafeArea,
  isEditMode,
  selectedLayerId,
  frameVersion,
  onSelectLayer,
  onMoveLayer,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const boundsRef = useRef<LayerBounds[]>([]);
  const dragStateRef = useRef<{
    layerId: DraggableLayerId;
    startClientX: number;
    startClientY: number;
    startLayerX: number;
    startLayerY: number;
  } | null>(null);

  const dims = getCanvasDimensions(aspectRatio, 'standard');

  useEffect(() => {
    let cancelled = false;

    const draw = () => {
      if (cancelled) return;
      const canvas = canvasRef.current;
      if (!canvas) return;
      if (canvas.width !== dims.width || canvas.height !== dims.height) {
        canvas.width = dims.width;
        canvas.height = dims.height;
      }
      const ctx = canvas.getContext('2d', { alpha: true });
      if (!ctx) return;

      boundsRef.current = renderOverlayScene(ctx, {
        dimensions: dims,
        aspectRatio,
        layers,
        content,
        background,
        backgroundTransform,
        includeBackground,
        showSafeArea,
        selectedLayerId: isEditMode ? selectedLayerId : null,
      });
    };

    draw();
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(draw).catch(() => undefined);
    }

    return () => {
      cancelled = true;
    };
  }, [
    dims.width,
    dims.height,
    dims.scale,
    aspectRatio,
    layers,
    content,
    background,
    backgroundTransform,
    includeBackground,
    showSafeArea,
    isEditMode,
    selectedLayerId,
    frameVersion,
  ]);

  const clientToCanvas = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * dims.width,
      y: ((clientY - rect.top) / rect.height) * dims.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isEditMode) return;
    const pt = clientToCanvas(e.clientX, e.clientY);

    // Search top-most first (reverse order)
    const hit = [...boundsRef.current]
      .reverse()
      .find(
        (b) =>
          pt.x >= b.x &&
          pt.x <= b.x + b.width &&
          pt.y >= b.y &&
          pt.y <= b.y + b.height
      );

    if (!hit) {
      onSelectLayer(null);
      return;
    }

    onSelectLayer(hit.id);
    const layer = layers[hit.id];
    dragStateRef.current = {
      layerId: hit.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startLayerX: layer.x,
      startLayerY: layer.y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragStateRef.current;
    const canvas = canvasRef.current;
    if (!drag || !canvas) return;

    const rect = canvas.getBoundingClientRect();
    const dxNorm = (e.clientX - drag.startClientX) / rect.width;
    const dyNorm = (e.clientY - drag.startClientY) / rect.height;

    const nextX = Math.max(0, Math.min(1, Number((drag.startLayerX + dxNorm).toFixed(4))));
    const nextY = Math.max(0, Math.min(1, Number((drag.startLayerY + dyNorm).toFixed(4))));
    onMoveLayer(drag.layerId, nextX, nextY);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragStateRef.current) {
      dragStateRef.current = null;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  return (
    <div className="preview-stage">
      <div
        className={`preview-frame ${!includeBackground || !background ? 'checkerboard' : ''}`}
        style={{ aspectRatio: aspectRatio.replace(':', ' / ') }}
      >
        <canvas
          ref={canvasRef}
          className={`preview-canvas ${isEditMode ? 'is-editable' : ''}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        />
      </div>
    </div>
  );
};
