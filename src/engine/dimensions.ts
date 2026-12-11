import { AspectRatio, CanvasDimensions, ResolutionPreset } from '../types/overlay';

const BASE_WIDTH = 1440;

const ASPECT_MAP: Record<AspectRatio, { w: number; h: number; label: string }> = {
  '3:4': { w: 1440, h: 1920, label: '3:4 (피드 기본)' },
  '9:16': { w: 1440, h: 2560, label: '9:16 (릴스 풀)' },
  '4:5': { w: 1440, h: 1800, label: '4:5 (인스타 세로)' },
  '1:1': { w: 1440, h: 1440, label: '1:1 (정방형)' },
};

export const ASPECT_RATIO_OPTIONS: { value: AspectRatio; label: string }[] = [
  { value: '3:4', label: '3:4 (1440×1920)' },
  { value: '9:16', label: '9:16 (릴스)' },
  { value: '4:5', label: '4:5 (인스타)' },
  { value: '1:1', label: '1:1 (정방형)' },
];

export function getCanvasDimensions(
  aspectRatio: AspectRatio,
  resolution: ResolutionPreset
): CanvasDimensions {
  const base = ASPECT_MAP[aspectRatio];
  const multiplier = resolution === '4k' ? 2 : 1;
  const width = base.w * multiplier;
  const height = base.h * multiplier;
  return {
    width,
    height,
    scale: width / BASE_WIDTH,
  };
}

export interface SafeAreaGuide {
  label: string;
  x: number; // 0..1
  y: number; // 0..1
  width: number; // 0..1
  height: number; // 0..1
  color: string;
  dashed?: boolean;
}

export interface SafeBounds {
  minX: number; // 0..1
  maxX: number; // 0..1
  minY: number; // 0..1
  maxY: number; // 0..1
}

export function getPrimarySafeBounds(aspectRatio: AspectRatio): SafeBounds {
  if (aspectRatio === '9:16') {
    return {
      minX: 0.05,
      maxX: 0.85,
      minY: 0.14,
      maxY: 0.86,
    };
  }
  return {
    minX: 0.05,
    maxX: 0.95,
    minY: 0.05,
    maxY: 0.95,
  };
}

/**
 * Returns safe area guides tailored to the selected aspect ratio.
 * Helps prevent Instagram Reels / Feed UI overlays from covering key text.
 */
export function getSafeAreaGuides(aspectRatio: AspectRatio): SafeAreaGuide[] {
  if (aspectRatio === '9:16') {
    return [
      {
        label: '릴스 안전 영역 (상/하단 & 우측 버튼 제외)',
        x: 0.05,
        y: 0.14,
        width: 0.8,
        height: 0.72,
        color: 'rgba(56, 189, 248, 0.75)',
        dashed: true,
      },
      {
        label: '3:4 피드 크롭 영역',
        x: 0,
        y: 0.125,
        width: 1,
        height: 0.75,
        color: 'rgba(250, 204, 21, 0.65)',
        dashed: true,
      },
    ];
  }

  return [
    {
      label: '안전 여백 (5%)',
      x: 0.05,
      y: 0.05,
      width: 0.9,
      height: 0.9,
      color: 'rgba(56, 189, 248, 0.65)',
      dashed: true,
    },
  ];
}
