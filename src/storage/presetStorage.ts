import { BUILTIN_PRESETS, DEFAULT_CONTENT } from '../presets/defaultPresets';
import {
  AspectRatio,
  OverlayContent,
  OverlayDesignPreset,
  ResolutionPreset,
} from '../types/overlay';

const PRESETS_KEY = 'climbthumb.presets.v1';
const STATE_KEY = 'climbthumb.state.v1';

export interface PersistedAppState {
  activePresetId: string;
  aspectRatio: AspectRatio;
  resolution: ResolutionPreset;
  content: OverlayContent;
}

export function clonePreset(preset: OverlayDesignPreset): OverlayDesignPreset {
  return JSON.parse(JSON.stringify(preset)) as OverlayDesignPreset;
}

export function loadPresets(): OverlayDesignPreset[] {
  try {
    const raw = localStorage.getItem(PRESETS_KEY);
    if (!raw) {
      return BUILTIN_PRESETS.map(clonePreset);
    }
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return BUILTIN_PRESETS.map(clonePreset);
    }

    // Ensure built-in presets exist if user cleared or upgraded
    const stored = parsed as OverlayDesignPreset[];
    const storedIds = new Set(stored.map((p) => p.id));
    const missingBuiltins = BUILTIN_PRESETS.filter((b) => !storedIds.has(b.id)).map(clonePreset);
    return [...stored, ...missingBuiltins];
  } catch {
    return BUILTIN_PRESETS.map(clonePreset);
  }
}

export function savePresets(presets: OverlayDesignPreset[]): void {
  try {
    localStorage.setItem(PRESETS_KEY, JSON.stringify(presets));
  } catch {
    // Ignore quota errors gracefully
  }
}

export function loadAppState(): PersistedAppState {
  const fallback: PersistedAppState = {
    activePresetId: BUILTIN_PRESETS[0].id,
    aspectRatio: BUILTIN_PRESETS[0].aspectRatio,
    resolution: 'standard',
    content: JSON.parse(JSON.stringify(DEFAULT_CONTENT)) as OverlayContent,
  };

  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PersistedAppState>;
    const savedGrades = Array.isArray(parsed.content?.grades)
      ? parsed.content.grades
      : fallback.content.grades;
    const savedIds = new Set(savedGrades.map((g) => g.id));
    const missingDefaultGrades = fallback.content.grades.filter((g) => !savedIds.has(g.id));

    const rawSubtitle = parsed.content?.subtitle;
    const rawTitle = parsed.content?.title;
    const subtitle =
      rawSubtitle === '금요일 퇴근클 더클 사당' ? fallback.content.subtitle : rawSubtitle;
    const title =
      rawTitle === '시간이 짧아 아쉬웠던 날 🧗' ? fallback.content.title : rawTitle;

    return {
      activePresetId: parsed.activePresetId || fallback.activePresetId,
      aspectRatio: parsed.aspectRatio || fallback.aspectRatio,
      resolution: parsed.resolution || fallback.resolution,
      content: {
        ...fallback.content,
        ...(parsed.content || {}),
        ...(subtitle !== undefined ? { subtitle } : {}),
        ...(title !== undefined ? { title } : {}),
        grades: [...savedGrades, ...missingDefaultGrades],
        failCount: typeof parsed.content?.failCount === 'number' ? parsed.content.failCount : 0,
      },
    };
  } catch {
    return fallback;
  }
}

export function saveAppState(state: PersistedAppState): void {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage errors
  }
}

export function exportPresetJson(preset: OverlayDesignPreset): string {
  return JSON.stringify(preset, null, 2);
}

export function exportAllPresetsJson(presets: OverlayDesignPreset[]): string {
  return JSON.stringify(presets, null, 2);
}

function isValidPresetObject(obj: unknown): obj is OverlayDesignPreset {
  if (!obj || typeof obj !== 'object') return false;
  const candidate = obj as Partial<OverlayDesignPreset>;
  if (typeof candidate.name !== 'string' || !candidate.layers || typeof candidate.layers !== 'object') {
    return false;
  }
  const requiredLayers = ['serial', 'date', 'subtitle', 'title', 'gym', 'divider', 'grades', 'gradient'];
  return requiredLayers.every((k) => k in (candidate.layers as unknown as Record<string, unknown>));
}

export function parseImportedPresetsJson(jsonText: string): OverlayDesignPreset[] {
  const parsed = JSON.parse(jsonText) as unknown;
  const list = Array.isArray(parsed) ? parsed : [parsed];
  const valid = list.filter(isValidPresetObject);
  if (valid.length === 0) {
    throw new Error('유효한 프리셋 JSON 형식이 아닙니다.');
  }
  const now = new Date().toISOString();
  return valid.map((p, idx) => ({
    ...clonePreset(p),
    id: `imported-${Date.now()}-${idx}`,
    isBuiltIn: false,
    updatedAt: now,
  }));
}
