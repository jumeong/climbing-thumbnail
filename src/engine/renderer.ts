import {
  AspectRatio,
  BackgroundTransform,
  CanvasDimensions,
  DividerLayerStyle,
  DraggableLayerId,
  GradesLayerStyle,
  GradientLayerStyle,
  LayerBounds,
  OverlayContent,
  OverlayLayers,
  TextLayerStyle,
} from '../types/overlay';
import { getPrimarySafeBounds, getSafeAreaGuides } from './dimensions';

export type BackgroundSource = HTMLImageElement | HTMLVideoElement | null;

export interface RenderOptions {
  dimensions: CanvasDimensions;
  aspectRatio: AspectRatio;
  layers: OverlayLayers;
  content: OverlayContent;
  background?: BackgroundSource;
  backgroundTransform?: BackgroundTransform;
  includeBackground: boolean;
  showSafeArea?: boolean;
  selectedLayerId?: DraggableLayerId | null;
}

const EMOJI_FALLBACK = ', "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji"';

function hexToRgba(hex: string, opacity: number): string {
  const clean = hex.replace('#', '').trim();
  let r = 0;
  let g = 0;
  let b = 0;

  if (clean.length === 3) {
    r = parseInt(clean[0] + clean[0], 16);
    g = parseInt(clean[1] + clean[1], 16);
    b = parseInt(clean[2] + clean[2], 16);
  } else if (clean.length === 6) {
    r = parseInt(clean.slice(0, 2), 16);
    g = parseInt(clean.slice(2, 4), 16);
    b = parseInt(clean.slice(4, 6), 16);
  }

  const a = Math.max(0, Math.min(1, opacity));
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function getSourceDimensions(source: BackgroundSource): { sw: number; sh: number } | null {
  if (!source) return null;
  if (source instanceof HTMLVideoElement) {
    if (source.videoWidth === 0 || source.videoHeight === 0) return null;
    return { sw: source.videoWidth, sh: source.videoHeight };
  }
  if (source.naturalWidth === 0 || source.naturalHeight === 0) return null;
  return { sw: source.naturalWidth, sh: source.naturalHeight };
}

function drawBackground(
  ctx: CanvasRenderingContext2D,
  dims: CanvasDimensions,
  source: BackgroundSource,
  transform?: BackgroundTransform
): void {
  const srcDims = getSourceDimensions(source);
  if (!source || !srcDims) return;

  const { sw, sh } = srcDims;
  const { width, height } = dims;
  const coverScale = Math.max(width / sw, height / sh);
  const userScale = transform?.scale ?? 1;
  const finalScale = coverScale * userScale;

  const drawW = sw * finalScale;
  const drawH = sh * finalScale;
  const offsetX = (transform?.offsetX ?? 0) * width;
  const offsetY = (transform?.offsetY ?? 0) * height;
  const dx = (width - drawW) / 2 + offsetX;
  const dy = (height - drawH) / 2 + offsetY;

  ctx.drawImage(source, dx, dy, drawW, drawH);
}

function drawGradient(
  ctx: CanvasRenderingContext2D,
  dims: CanvasDimensions,
  style: GradientLayerStyle
): void {
  if (!style.visible || style.opacity <= 0) return;

  const startY = Math.max(0, Math.min(1, style.startY)) * dims.height;
  const endY = Math.max(startY + 1, Math.min(1, style.endY) * dims.height);

  const grad = ctx.createLinearGradient(0, startY, 0, dims.height);
  grad.addColorStop(0, hexToRgba(style.color, 0));
  const endStop = Math.min(1, endY / dims.height);
  grad.addColorStop(endStop, hexToRgba(style.color, style.opacity));
  if (endStop < 1) {
    grad.addColorStop(1, hexToRgba(style.color, style.opacity));
  }

  ctx.save();
  ctx.fillStyle = grad;
  ctx.fillRect(0, startY, dims.width, dims.height - startY);
  ctx.restore();
}

function setLetterSpacing(ctx: CanvasRenderingContext2D, spacingPx: number): void {
  if ('letterSpacing' in ctx) {
    (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${spacingPx}px`;
  }
}

interface SafeRectPx {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  maxWidth: number;
}

function getSafeRectPx(aspectRatio: AspectRatio, dims: CanvasDimensions): SafeRectPx {
  const b = getPrimarySafeBounds(aspectRatio);
  const pad = 12 * dims.scale;
  const minX = b.minX * dims.width + pad;
  const maxX = b.maxX * dims.width - pad;
  const minY = b.minY * dims.height + pad;
  const maxY = b.maxY * dims.height - pad;
  return {
    minX,
    maxX,
    minY,
    maxY,
    maxWidth: Math.max(40, maxX - minX),
  };
}

function splitGraphemes(text: string): string[] {
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    const segmenter = new Intl.Segmenter('ko', { granularity: 'grapheme' });
    return Array.from(segmenter.segment(text), (seg) => seg.segment);
  }
  return Array.from(text);
}

function wrapTextToWidth(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const rawLines = text.split('\n');
  const wrapped: string[] = [];

  for (const rawLine of rawLines) {
    if (!rawLine || ctx.measureText(rawLine).width <= maxWidth) {
      wrapped.push(rawLine);
      continue;
    }

    const graphemes = splitGraphemes(rawLine);
    let current = '';
    for (const ch of graphemes) {
      const candidate = current + ch;
      if (current && ctx.measureText(candidate).width > maxWidth) {
        wrapped.push(current.trimEnd());
        current = ch.trimStart();
      } else {
        current = candidate;
      }
    }
    if (current) wrapped.push(current);
  }

  return wrapped;
}

function clampHorizontal(boxX: number, boxWidth: number, safe: SafeRectPx): number {
  const maxAllowedX = Math.max(safe.minX, safe.maxX - boxWidth);
  return Math.max(safe.minX, Math.min(maxAllowedX, boxX));
}

function clampVertical(boxY: number, boxHeight: number, safe: SafeRectPx): number {
  const maxAllowedY = Math.max(safe.minY, safe.maxY - boxHeight);
  return Math.max(safe.minY, Math.min(maxAllowedY, boxY));
}

function drawTextLayer(
  ctx: CanvasRenderingContext2D,
  dims: CanvasDimensions,
  id: DraggableLayerId,
  text: string,
  style: TextLayerStyle,
  safe: SafeRectPx,
  shiftY: number,
  dryRun: boolean
): LayerBounds | null {
  if (!style.visible || !text.trim()) return null;

  const s = dims.scale;
  const fontSize = Math.max(8, style.fontSize * s);
  const padX = style.paddingX * s;
  const padY = style.paddingY * s;
  const radius = style.borderRadius * s;
  const lineH = fontSize * style.lineHeight;

  ctx.save();
  ctx.font = `${style.fontWeight} ${fontSize}px ${style.fontFamily}${EMOJI_FALLBACK}`;
  ctx.textBaseline = 'top';
  ctx.textAlign = style.align;
  setLetterSpacing(ctx, style.letterSpacing * s);

  const maxContentW = Math.max(20, safe.maxWidth - padX * 2);
  const lines = wrapTextToWidth(ctx, text, maxContentW);

  let maxLineWidth = 0;
  for (const line of lines) {
    const measured = ctx.measureText(line).width;
    if (measured > maxLineWidth) maxLineWidth = measured;
  }

  const contentHeight = lines.length * lineH;
  const boxWidth = Math.min(safe.maxWidth, maxLineWidth + padX * 2);
  const boxHeight = contentHeight + padY * 2;

  const anchorX = style.x * dims.width;
  const anchorY = style.y * dims.height + shiftY;

  let boxX = anchorX;
  if (style.align === 'center') boxX = anchorX - boxWidth / 2;
  else if (style.align === 'right') boxX = anchorX - boxWidth;

  boxX = clampHorizontal(boxX, boxWidth, safe);
  const boxY = dryRun ? anchorY : clampVertical(anchorY, boxHeight, safe);

  if (!dryRun) {
    if (style.backgroundOpacity > 0) {
      ctx.save();
      ctx.fillStyle = hexToRgba(style.backgroundColor, style.backgroundOpacity);
      if (radius > 0) {
        drawRoundedRect(ctx, boxX, boxY, boxWidth, boxHeight, radius);
        ctx.fill();
      } else {
        ctx.fillRect(boxX, boxY, boxWidth, boxHeight);
      }
      ctx.restore();
    }

    if (style.textShadow) {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
      ctx.shadowBlur = 10 * s;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 2 * s;
    }

    ctx.fillStyle = style.color;
    let textX = boxX + padX;
    if (style.align === 'center') textX = boxX + boxWidth / 2;
    else if (style.align === 'right') textX = boxX + boxWidth - padX;

    const verticalOffset = (lineH - fontSize) / 2;
    lines.forEach((line, idx) => {
      ctx.fillText(line, textX, boxY + padY + idx * lineH + verticalOffset);
    });
  }

  ctx.restore();

  return {
    id,
    x: boxX,
    y: boxY,
    width: boxWidth,
    height: boxHeight,
  };
}

function drawDividerLayer(
  ctx: CanvasRenderingContext2D,
  dims: CanvasDimensions,
  style: DividerLayerStyle,
  safe: SafeRectPx,
  shiftY: number,
  dryRun: boolean
): LayerBounds | null {
  if (!style.visible || style.opacity <= 0) return null;

  const lineW = Math.min(safe.maxWidth, style.width * dims.width);
  const thickness = Math.max(1, style.thickness * dims.scale);
  const anchorX = style.x * dims.width;
  const anchorY = style.y * dims.height + shiftY;

  let x = anchorX;
  if (style.align === 'center') x = anchorX - lineW / 2;
  else if (style.align === 'right') x = anchorX - lineW;

  x = clampHorizontal(x, lineW, safe);
  const y = dryRun ? anchorY : clampVertical(anchorY, thickness, safe);

  if (!dryRun) {
    ctx.save();
    ctx.fillStyle = hexToRgba(style.color, style.opacity);
    ctx.fillRect(x, y, lineW, thickness);
    ctx.restore();
  }

  const hitPad = 12 * dims.scale;
  return {
    id: 'divider',
    x,
    y: y - hitPad,
    width: lineW,
    height: thickness + hitPad * 2,
  };
}

function drawGradesLayer(
  ctx: CanvasRenderingContext2D,
  dims: CanvasDimensions,
  content: OverlayContent,
  style: GradesLayerStyle,
  safe: SafeRectPx,
  shiftY: number,
  dryRun: boolean
): LayerBounds | null {
  if (!style.visible) return null;

  const visibleItems = content.grades.filter((g) => style.showZero || g.count > 0);
  const showFail = (content.failCount ?? 0) > 0;
  if (visibleItems.length === 0 && !showFail) return null;

  const s = dims.scale;
  const circleSize = Math.max(10, style.circleSize * s);
  const radius = circleSize / 2;
  const gap = style.gap * s;
  const fontSize = Math.max(10, style.fontSize * s);
  const innerGap = 8 * s;

  ctx.save();
  ctx.font = `${style.fontWeight} ${fontSize}px ${style.fontFamily}${EMOJI_FALLBACK}`;

  const itemMetrics = visibleItems.map((item) => {
    const countLabel = `${item.count}${style.unitText}`;
    const textW = ctx.measureText(countLabel).width;
    if (style.countPosition === 'right') {
      return {
        item,
        countLabel,
        itemW: circleSize + innerGap + textW,
        itemH: Math.max(circleSize, fontSize),
      };
    }
    if (style.countPosition === 'below') {
      return {
        item,
        countLabel,
        itemW: Math.max(circleSize, textW),
        itemH: circleSize + innerGap * 0.7 + fontSize,
      };
    }
    return {
      item,
      countLabel,
      itemW: circleSize,
      itemH: circleSize,
    };
  });

  const failLabel = showFail ? `✕ ${content.failCount}${style.unitText}` : '';
  const failWidth = showFail ? ctx.measureText(failLabel).width : 0;
  const failHeight = showFail ? Math.max(circleSize, fontSize) : 0;

  const totalItemsCount = itemMetrics.length + (showFail ? 1 : 0);
  const totalWidth =
    itemMetrics.reduce((acc, m) => acc + m.itemW, 0) +
    failWidth +
    Math.max(0, totalItemsCount - 1) * gap;
  const maxHeight = Math.max(
    failHeight,
    ...(itemMetrics.length > 0 ? itemMetrics.map((m) => m.itemH) : [0])
  );

  const anchorX = style.x * dims.width;
  const anchorY = style.y * dims.height + shiftY;

  let startX = anchorX;
  if (style.align === 'center') startX = anchorX - totalWidth / 2;
  else if (style.align === 'right') startX = anchorX - totalWidth;

  startX = clampHorizontal(startX, totalWidth, safe);
  const startY = dryRun ? anchorY : clampVertical(anchorY, maxHeight, safe);

  if (!dryRun) {
    let cursorX = startX;
    for (const metric of itemMetrics) {
      const cx =
        style.countPosition === 'below'
          ? cursorX + metric.itemW / 2
          : cursorX + radius;
      const cy =
        style.countPosition === 'below'
          ? startY + radius
          : startY + metric.itemH / 2;

      // Circle
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fillStyle = metric.item.color;
      ctx.fill();

      if (style.circleBorderWidth > 0) {
        ctx.lineWidth = style.circleBorderWidth * s;
        ctx.strokeStyle = style.circleBorderColor;
        ctx.stroke();
      }

      // Count text
      if (style.countPosition === 'inside') {
        ctx.fillStyle = metric.item.textColor || style.countColor;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(metric.countLabel, cx, cy + 1 * s);
      } else if (style.countPosition === 'right') {
        ctx.fillStyle = style.countColor;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(metric.countLabel, cx + radius + innerGap, cy + 1 * s);
      } else {
        ctx.fillStyle = style.countColor;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(metric.countLabel, cx, startY + circleSize + innerGap * 0.7);
      }

      cursorX += metric.itemW + gap;
    }

    if (showFail) {
      ctx.fillStyle = style.countColor;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(failLabel, cursorX, startY + maxHeight / 2 + 1 * s);
    }
  }

  ctx.restore();

  return {
    id: 'grades',
    x: startX,
    y: startY,
    width: totalWidth,
    height: maxHeight,
  };
}

function drawSafeAreaGuides(
  ctx: CanvasRenderingContext2D,
  dims: CanvasDimensions,
  aspectRatio: AspectRatio
): void {
  const guides = getSafeAreaGuides(aspectRatio);
  const s = dims.scale;

  ctx.save();
  for (const guide of guides) {
    const gx = guide.x * dims.width;
    const gy = guide.y * dims.height;
    const gw = guide.width * dims.width;
    const gh = guide.height * dims.height;

    ctx.strokeStyle = guide.color;
    ctx.lineWidth = Math.max(2, 2.5 * s);
    ctx.setLineDash(guide.dashed ? [12 * s, 8 * s] : []);
    ctx.strokeRect(gx, gy, gw, gh);

    ctx.setLineDash([]);
    const labelSize = Math.max(12, 22 * s);
    ctx.font = `600 ${labelSize}px "Pretendard Variable", sans-serif`;
    ctx.fillStyle = guide.color;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(guide.label, gx + 10 * s, gy + 10 * s);
  }
  ctx.restore();
}

function drawSelectionBox(
  ctx: CanvasRenderingContext2D,
  dims: CanvasDimensions,
  bounds: LayerBounds
): void {
  const s = dims.scale;
  const pad = 8 * s;

  ctx.save();
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = Math.max(2, 3 * s);
  ctx.setLineDash([10 * s, 6 * s]);
  ctx.strokeRect(
    bounds.x - pad,
    bounds.y - pad,
    bounds.width + pad * 2,
    bounds.height + pad * 2
  );
  ctx.restore();
}

export function renderOverlayScene(
  ctx: CanvasRenderingContext2D,
  options: RenderOptions
): LayerBounds[] {
  const {
    dimensions,
    aspectRatio,
    layers,
    content,
    background = null,
    backgroundTransform,
    includeBackground,
    showSafeArea = false,
    selectedLayerId = null,
  } = options;

  ctx.clearRect(0, 0, dimensions.width, dimensions.height);

  if (includeBackground && background) {
    drawBackground(ctx, dimensions, background, backgroundTransform);
  }

  // Bottom gradient
  drawGradient(ctx, dimensions, layers.gradient);

  const safe = getSafeRectPx(aspectRatio, dimensions);

  const runLayerPass = (shiftY: number, dryRun: boolean): LayerBounds[] => {
    const list: LayerBounds[] = [];
    const push = (b: LayerBounds | null) => {
      if (b) list.push(b);
    };
    push(drawTextLayer(ctx, dimensions, 'serial', content.serial, layers.serial, safe, shiftY, dryRun));
    push(drawTextLayer(ctx, dimensions, 'date', content.date, layers.date, safe, shiftY, dryRun));
    push(drawTextLayer(ctx, dimensions, 'subtitle', content.subtitle, layers.subtitle, safe, shiftY, dryRun));
    push(drawTextLayer(ctx, dimensions, 'title', content.title, layers.title, safe, shiftY, dryRun));
    push(drawDividerLayer(ctx, dimensions, layers.divider, safe, shiftY, dryRun));
    push(drawTextLayer(ctx, dimensions, 'gym', content.gym, layers.gym, safe, shiftY, dryRun));
    push(drawGradesLayer(ctx, dimensions, content, layers.grades, safe, shiftY, dryRun));
    return list;
  };

  const measuredBounds = runLayerPass(0, true);
  let shiftY = 0;
  if (measuredBounds.length > 0) {
    const minTop = Math.min(...measuredBounds.map((b) => b.y));
    const maxBottom = Math.max(...measuredBounds.map((b) => b.y + b.height));
    if (maxBottom > safe.maxY) {
      shiftY = safe.maxY - maxBottom;
    }
    if (minTop + shiftY < safe.minY) {
      shiftY = safe.minY - minTop;
    }
  }

  const boundsList = runLayerPass(shiftY, false);

  if (showSafeArea) {
    drawSafeAreaGuides(ctx, dimensions, aspectRatio);
  }

  if (selectedLayerId) {
    const target = boundsList.find((b) => b.id === selectedLayerId);
    if (target) {
      drawSelectionBox(ctx, dimensions, target);
    }
  }

  return boundsList;
}
