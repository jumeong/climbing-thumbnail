import {
  AspectRatio,
  BackgroundTransform,
  OverlayContent,
  OverlayLayers,
  ResolutionPreset,
} from '../types/overlay';
import { getCanvasDimensions } from './dimensions';
import { BackgroundSource, renderOverlayScene } from './renderer';

export interface ExportRequest {
  aspectRatio: AspectRatio;
  resolution: ResolutionPreset;
  layers: OverlayLayers;
  content: OverlayContent;
  background: BackgroundSource;
  backgroundTransform: BackgroundTransform;
  includeBackground: boolean;
}

export interface ExportResult {
  blob: Blob;
  url: string;
  filename: string;
  width: number;
  height: number;
}

function sanitizeFileSegment(text: string): string {
  return text
    .trim()
    .replace(/[^\p{L}\p{N}_-]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
}

export async function generatePngExport(req: ExportRequest): Promise<ExportResult> {
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  const dims = getCanvasDimensions(req.aspectRatio, req.resolution);
  const canvas = document.createElement('canvas');
  canvas.width = dims.width;
  canvas.height = dims.height;

  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) {
    throw new Error('Canvas 2D 컨텍스트를 생성할 수 없습니다.');
  }

  renderOverlayScene(ctx, {
    dimensions: dims,
    aspectRatio: req.aspectRatio,
    layers: req.layers,
    content: req.content,
    background: req.background,
    backgroundTransform: req.backgroundTransform,
    includeBackground: req.includeBackground,
    showSafeArea: false,
    selectedLayerId: null,
  });

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error('PNG 인코딩에 실패했습니다.'));
      },
      'image/png',
      1.0
    );
  });

  const serialPart = sanitizeFileSegment(req.content.serial) || 'climbing';
  const kindPart = req.includeBackground ? 'thumbnail' : 'overlay';
  const resPart = req.resolution === '4k' ? '-4k' : '';
  const filename = `${serialPart}-${kindPart}${resPart}.png`;
  const url = URL.createObjectURL(blob);

  return {
    blob,
    url,
    filename,
    width: dims.width,
    height: dims.height,
  };
}

export function canUseWebShareFiles(blob: Blob, filename: string): boolean {
  if (typeof navigator === 'undefined' || !navigator.share || !navigator.canShare) {
    return false;
  }
  try {
    const file = new File([blob], filename, { type: 'image/png' });
    return navigator.canShare({ files: [file] });
  } catch {
    return false;
  }
}

export async function sharePngFile(blob: Blob, filename: string): Promise<'shared' | 'cancelled' | 'unsupported'> {
  if (!canUseWebShareFiles(blob, filename)) {
    return 'unsupported';
  }
  try {
    const file = new File([blob], filename, { type: 'image/png' });
    await navigator.share({
      files: [file],
      title: filename,
    });
    return 'shared';
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return 'cancelled';
    }
    throw err;
  }
}

export function downloadPngUrl(url: string, filename: string): void {
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
