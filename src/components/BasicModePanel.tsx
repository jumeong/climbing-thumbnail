import React, { useRef, useState } from 'react';
import { ASPECT_RATIO_OPTIONS } from '../engine/dimensions';
import { MediaState } from '../hooks/useMediaLoader';
import {
  AspectRatio,
  BackgroundTransform,
  OverlayContent,
  ResolutionPreset,
} from '../types/overlay';

interface BasicModePanelProps {
  content: OverlayContent;
  aspectRatio: AspectRatio;
  resolution: ResolutionPreset;
  media: MediaState;
  backgroundTransform: BackgroundTransform;
  isExporting: boolean;
  onChangeContent: (next: OverlayContent) => void;
  onChangeAspectRatio: (ratio: AspectRatio) => void;
  onChangeResolution: (res: ResolutionPreset) => void;
  onChangeBackgroundTransform: (next: BackgroundTransform) => void;
  onExport: (includeBackground: boolean) => void;
}

const WEEKDAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

function formatDateObj(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const day = WEEKDAYS[date.getDay()];
  return `${y}. ${m}. ${d} ${day}`;
}

function formatTodayString(): string {
  return formatDateObj(new Date());
}

function parseToIsoDate(dateStr: string): string {
  const match = dateStr.match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})/);
  if (!match) {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`;
  }
  const [, y, m, d] = match;
  return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
}

function formatIsoToOverlayDate(iso: string): string {
  const parts = iso.split('-').map((n) => parseInt(n, 10));
  if (parts.length !== 3 || parts.some(Number.isNaN)) return formatTodayString();
  const [y, m, d] = parts;
  return formatDateObj(new Date(y, m - 1, d));
}

function incrementSerial(serial: string): string {
  const match = serial.match(/^(.*?)(\d+)(\D*)$/);
  if (!match) return serial;
  const num = parseInt(match[2], 10) + 1;
  const padded = String(num).padStart(match[2].length, '0');
  return `${match[1]}${padded}${match[3]}`;
}

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '00:00.0';
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${String(mins).padStart(2, '0')}:${rem.toFixed(1).padStart(4, '0')}`;
}

export const BasicModePanel: React.FC<BasicModePanelProps> = ({
  content,
  aspectRatio,
  resolution,
  media,
  backgroundTransform,
  isExporting,
  onChangeContent,
  onChangeAspectRatio,
  onChangeResolution,
  onChangeBackgroundTransform,
  onExport,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isReorderingGrades, setIsReorderingGrades] = useState(false);

  const moveGrade = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= content.grades.length) return;
    const next = [...content.grades];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    onChangeContent({ ...content, grades: next });
  };

  const updateGradeCount = (id: string, delta: number) => {
    onChangeContent({
      ...content,
      grades: content.grades.map((g) =>
        g.id === id ? { ...g, count: Math.max(0, g.count + delta) } : g
      ),
    });
  };

  const updateFailCount = (delta: number) => {
    onChangeContent({
      ...content,
      failCount: Math.max(0, (content.failCount ?? 0) + delta),
    });
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      media.loadFile(file);
    }
    e.target.value = '';
  };

  return (
    <div className="panel-stack">
      {/* 1. Background Media & Video Frame Selection */}
      <section className="card">
        <div className="card-header">
          <h2>배경 미디어</h2>
          <div className="btn-row">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => fileInputRef.current?.click()}
            >
              {media.kind === 'none' ? '사진/영상 불러오기' : '미디어 변경'}
            </button>
            {media.kind !== 'none' && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={media.clearMedia}
              >
                제거
              </button>
            )}
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,video/*"
            hidden
            onChange={handleFileSelect}
          />
        </div>

        {media.isLoading && <p className="hint-text">미디어를 불러오는 중...</p>}
        {media.error && <p className="error-text">{media.error}</p>}

        {media.kind === 'video' && (
          <div className="video-controls">
            <div className="video-scrubber-row">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={media.togglePlay}
              >
                {media.isPlaying ? '일시정지' : '재생'}
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => media.stepFrame(-1)}
              >
                -1F
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => media.stepFrame(1)}
              >
                +1F
              </button>
              <span className="mono-time">
                {formatTime(media.currentTime)} / {formatTime(media.duration)}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={media.duration || 1}
              step={0.01}
              value={media.currentTime}
              onChange={(e) => media.seekTo(parseFloat(e.target.value))}
              className="range-slider"
              aria-label="영상 프레임 선택"
            />
          </div>
        )}

        {media.kind !== 'none' && (
          <div className="bg-adjust-grid">
            <label className="field-inline">
              <span>확대 ({backgroundTransform.scale.toFixed(2)}x)</span>
              <input
                type="range"
                min={1}
                max={2.5}
                step={0.02}
                value={backgroundTransform.scale}
                onChange={(e) =>
                  onChangeBackgroundTransform({
                    ...backgroundTransform,
                    scale: parseFloat(e.target.value),
                  })
                }
              />
            </label>
            <label className="field-inline">
              <span>좌우 위치</span>
              <input
                type="range"
                min={-0.4}
                max={0.4}
                step={0.01}
                value={backgroundTransform.offsetX}
                onChange={(e) =>
                  onChangeBackgroundTransform({
                    ...backgroundTransform,
                    offsetX: parseFloat(e.target.value),
                  })
                }
              />
            </label>
            <label className="field-inline">
              <span>상하 위치</span>
              <input
                type="range"
                min={-0.4}
                max={0.4}
                step={0.01}
                value={backgroundTransform.offsetY}
                onChange={(e) =>
                  onChangeBackgroundTransform({
                    ...backgroundTransform,
                    offsetY: parseFloat(e.target.value),
                  })
                }
              />
            </label>
          </div>
        )}
      </section>

      {/* 2. Text Content */}
      <section className="card">
        <div className="card-header">
          <h2>텍스트 입력</h2>
        </div>

        <div className="form-grid-2">
          <div className="field">
            <div className="field-label-row">
              <label htmlFor="input-serial">일련번호</label>
              <button
                type="button"
                className="chip-btn"
                onClick={() =>
                  onChangeContent({ ...content, serial: incrementSerial(content.serial) })
                }
              >
                +1
              </button>
            </div>
            <input
              id="input-serial"
              type="text"
              value={content.serial}
              onChange={(e) => onChangeContent({ ...content, serial: e.target.value })}
              placeholder="#192"
            />
          </div>

          <div className="field">
            <div className="field-label-row">
              <label htmlFor="input-date">날짜 및 요일</label>
              <div className="btn-row">
                <span className="chip-btn date-picker-chip">
                  달력
                  <input
                    type="date"
                    className="date-picker-overlay"
                    value={parseToIsoDate(content.date)}
                    onClick={(e) => {
                      try {
                        e.currentTarget.showPicker?.();
                      } catch {
                        // ignore on browsers without showPicker
                      }
                    }}
                    onChange={(e) => {
                      if (e.target.value) {
                        onChangeContent({
                          ...content,
                          date: formatIsoToOverlayDate(e.target.value),
                        });
                      }
                    }}
                    aria-label="달력에서 날짜 선택"
                  />
                </span>
                <button
                  type="button"
                  className="chip-btn"
                  onClick={() => onChangeContent({ ...content, date: formatTodayString() })}
                >
                  오늘
                </button>
              </div>
            </div>
            <input
              id="input-date"
              type="text"
              value={content.date}
              onChange={(e) => onChangeContent({ ...content, date: e.target.value })}
              placeholder="2026. 12. 11 FRI"
            />
          </div>
        </div>

        <div className="field">
          <label htmlFor="input-subtitle">소제목</label>
          <input
            id="input-subtitle"
            type="text"
            value={content.subtitle}
            onChange={(e) => onChangeContent({ ...content, subtitle: e.target.value })}
            placeholder="금요일 퇴근클 더클 사당"
          />
        </div>

        <div className="field">
          <label htmlFor="input-title">메인 제목 (줄바꿈 지원)</label>
          <textarea
            id="input-title"
            rows={2}
            value={content.title}
            onChange={(e) => onChangeContent({ ...content, title: e.target.value })}
            placeholder="시간이 짧아 아쉬웠던 날 🧗"
          />
        </div>

        <div className="field">
          <label htmlFor="input-gym">암장 이름</label>
          <input
            id="input-gym"
            type="text"
            value={content.gym}
            onChange={(e) => onChangeContent({ ...content, gym: e.target.value })}
            placeholder="더클라임 사당점"
          />
        </div>
      </section>

      {/* 3. Grade Counts */}
      <section className="card">
        <div className="card-header">
          <h2>난이도별 완등 & 실패(✕)</h2>
          <div className="btn-row">
            <button
              type="button"
              className={`chip-toggle ${isReorderingGrades ? 'active' : ''}`}
              onClick={() => setIsReorderingGrades((v) => !v)}
            >
              {isReorderingGrades ? '순서 완료' : '순서 변경'}
            </button>
          </div>
        </div>

        <div className="grades-stepper-grid">
          {content.grades.map((grade, idx) => (
            <div key={grade.id} className="grade-stepper-item">
              <div className="grade-stepper-label">
                <span
                  className="grade-dot-swatch"
                  style={{ backgroundColor: grade.color }}
                />
                <span>{grade.label}</span>
              </div>
              {isReorderingGrades ? (
                <div className="grade-stepper-controls">
                  <button
                    type="button"
                    className="stepper-btn"
                    disabled={idx === 0}
                    onClick={() => moveGrade(idx, -1)}
                    aria-label={`${grade.label} 앞으로`}
                  >
                    ◀
                  </button>
                  <button
                    type="button"
                    className="stepper-btn"
                    disabled={idx === content.grades.length - 1}
                    onClick={() => moveGrade(idx, 1)}
                    aria-label={`${grade.label} 뒤로`}
                  >
                    ▶
                  </button>
                </div>
              ) : (
                <div className="grade-stepper-controls">
                  <button
                    type="button"
                    className="stepper-btn"
                    onClick={() => updateGradeCount(grade.id, -1)}
                    aria-label={`${grade.label} 감소`}
                  >
                    −
                  </button>
                  <span className="stepper-count">{grade.count}</span>
                  <button
                    type="button"
                    className="stepper-btn"
                    onClick={() => updateGradeCount(grade.id, 1)}
                    aria-label={`${grade.label} 증가`}
                  >
                    +
                  </button>
                </div>
              )}
            </div>
          ))}

          <div className="grade-stepper-item is-fail-item">
            <div className="grade-stepper-label">
              <span className="fail-x-badge">✕</span>
              <span>실패</span>
            </div>
            <div className="grade-stepper-controls">
              <button
                type="button"
                className="stepper-btn"
                onClick={() => updateFailCount(-1)}
                aria-label="실패 개수 감소"
              >
                −
              </button>
              <span className="stepper-count">{content.failCount ?? 0}</span>
              <button
                type="button"
                className="stepper-btn"
                onClick={() => updateFailCount(1)}
                aria-label="실패 개수 증가"
              >
                +
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Output Format & Export */}
      <section className="card">
        <div className="card-header">
          <h2>출력 설정 & 내보내기</h2>
        </div>

        <div className="form-grid-2">
          <div className="field">
            <label htmlFor="select-ratio">화면 비율</label>
            <select
              id="select-ratio"
              value={aspectRatio}
              onChange={(e) => onChangeAspectRatio(e.target.value as AspectRatio)}
            >
              {ASPECT_RATIO_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="select-res">해상도</label>
            <select
              id="select-res"
              value={resolution}
              onChange={(e) => onChangeResolution(e.target.value as ResolutionPreset)}
            >
              <option value="standard">기본 (1440px 기준)</option>
              <option value="4k">4K 고해상도 (2x)</option>
            </select>
          </div>
        </div>

        <div className="export-actions">
          <button
            type="button"
            className="btn btn-primary"
            disabled={isExporting}
            onClick={() => onExport(false)}
          >
            {isExporting ? '생성 중...' : '투명 오버레이 PNG'}
          </button>
          <button
            type="button"
            className="btn btn-accent"
            disabled={isExporting || media.kind === 'none'}
            onClick={() => onExport(true)}
            title={media.kind === 'none' ? '먼저 사진이나 영상을 불러오세요' : undefined}
          >
            {isExporting ? '생성 중...' : '합성 썸네일 PNG'}
          </button>
        </div>
        {media.kind === 'none' && (
          <p className="hint-text">
            합성 썸네일을 출력하려면 상단에서 사진 또는 영상을 불러와주세요.
          </p>
        )}
      </section>
    </div>
  );
};
