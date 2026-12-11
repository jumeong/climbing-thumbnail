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
import { getSafeAreaGuides } from './dimensions';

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

function drawTextLayer(
  ctx: CanvasRenderingContext2D,
  dims: CanvasDimensions,
  id: DraggableLayerId,
  text: string,
  style: TextLayerStyle
): LayerBounds | null {
  if (!style.visible || !text.trim()) return null;

  const s = dims.scale;
  const fontSize = Math.max(8, style.fontSize * s);
  const padX = style.paddingX * s;
  const padY = style.paddingY * s;
  const radius = style.borderRadius * s;
  const lineH = fontSize * style.lineHeight;
  const lines = text.split('\n');

  ctx.save();
  ctx.font = `${style.fontWeight} ${fontSize}px ${style.fontFamily}${EMOJI_FALLBACK}`;
  ctx.textBaseline = 'top';
  ctx.textAlign = style.align;
  setLetterSpacing(ctx, style.letterSpacing * s);

  let maxLineWidth = 0;
  for (const line of lines) {
    const measured = ctx.measureText(line).width;
    if (measured > maxLineWidth) maxLineWidth = measured;
  }

  const contentHeight = lines.length * lineH;
  const boxWidth = maxLineWidth + padX * 2;
  const boxHeight = contentHeight + padY * 2;

  const anchorX = style.x * dims.width;
  const anchorY = style.y * dims.height;

  let boxX = anchorX;
  if (style.align === 'center') boxX = anchorX - boxWidth / 2;
  else if (style.align === 'right') boxX = anchorX - boxWidth;

  const boxY = anchorY;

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
  style: DividerLayerStyle
): LayerBounds | null {
  if (!style.visible || style.opacity <= 0) return null;

  const lineW = style.width * dims.width;
  const thickness = Math.max(1, style.thickness * dims.scale);
  const anchorX = style.x * dims.width;
  const anchorY = style.y * dims.height;

  let x = anchorX;
  if (style.align === 'center') x = anchorX - lineW / 2;
  else if (style.align === 'right') x = anchorX - lineW;

  ctx.save();
  ctx.fillStyle = hexToRgba(style.color, style.opacity);
  ctx.fillRect(x, anchorY, lineW, thickness);
  ctx.restore();

  const hitPad = 12 * dims.scale;
  return {
    id: 'divider',
    x,
    y: anchorY - hitPad,
    width: lineW,
    height: thickness + hitPad * 2,
  };
}

function drawGradesLayer(
  ctx: CanvasRenderingContext2D,
  dims: CanvasDimensions,
  content: OverlayContent,
  style: GradesLayerStyle
): LayerBounds | null {
  if (!style.visible) return null;

  const visibleItems = content.grades.filter((g) => style.showZero || g.count > 0);
  if (visibleItems.length === 0) return null;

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

  const totalWidth =
    itemMetrics.reduce((acc, m) => acc + m.itemW, 0) +
    Math.max(0, itemMetrics.length - 1) * gap;
  const maxHeight = Math.max(...itemMetrics.map((m) => m.itemH));

  const anchorX = style.x * dims.width;
  const anchorY = style.y * dims.height;

  let startX = anchorX;
  if (style.align === 'center') startX = anchorX - totalWidth / 2;
  else if (style.align === 'right') startX = anchorX - totalWidth;

  let cursorX = startX;
  for (const metric of itemMetrics) {
    const cx =
      style.countPosition === 'below'
        ? cursorX + metric.itemW / 2
        : cursorX + radius;
    const cy =
      style.countPosition === 'below'
        ? anchorY + radius
        : anchorY + metric.itemH / 2;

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
      ctx.fillText(metric.countLabel, cx, anchorY + circleSize + innerGap * 0.7);
    }

    cursorX += metric.itemW + gap;
  }

  ctx.restore();

  return {
    id: 'grades',
    x: startX,
    y: anchorY,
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

  const boundsList: LayerBounds[] = [];

  const pushBounds = (b: LayerBounds | null) => {
    if (b) boundsList.push(b);
  };

  pushBounds(drawTextLayer(ctx, dimensions, 'serial', content.serial, layers.serial));
  pushBounds(drawTextLayer(ctx, dimensions, 'date', content.date, layers.date));
  pushBounds(drawTextLayer(ctx, dimensions, 'subtitle', content.subtitle, layers.subtitle));
  pushBounds(drawTextLayer(ctx, dimensions, 'title', content.title, layers.title));
  pushBounds(drawDividerLayer(ctx, dimensions, layers.divider));
  pushBounds(drawTextLayer(ctx, dimensions, 'gym', content.gym, layers.gym));
  pushBounds(drawGradesLayer(ctx, dimensions, content, layers.grades));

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
