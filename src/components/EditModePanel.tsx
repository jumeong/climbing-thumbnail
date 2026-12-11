import React from 'react';
import { FONT_OPTIONS } from '../presets/defaultPresets';
import {
  DividerLayerStyle,
  DraggableLayerId,
  GradeCountPosition,
  GradeItem,
  GradesLayerStyle,
  GradientLayerStyle,
  LayerId,
  OverlayContent,
  OverlayLayers,
  TextAlign,
  TextLayerStyle,
} from '../types/overlay';

interface EditModePanelProps {
  layers: OverlayLayers;
  content: OverlayContent;
  activeLayerId: LayerId;
  onSelectLayer: (id: LayerId) => void;
  onChangeLayers: (next: OverlayLayers) => void;
  onChangeContent: (next: OverlayContent) => void;
}

const LAYER_TABS: { id: LayerId; label: string }[] = [
  { id: 'serial', label: '일련번호' },
  { id: 'date', label: '날짜/요일' },
  { id: 'subtitle', label: '소제목' },
  { id: 'title', label: '메인제목' },
  { id: 'gym', label: '암장' },
  { id: 'divider', label: '구분선' },
  { id: 'grades', label: '난이도' },
  { id: 'gradient', label: '그라데이션' },
];

type TextLayerKey = 'serial' | 'date' | 'subtitle' | 'title' | 'gym';

function isTextLayerKey(id: LayerId): id is TextLayerKey {
  return id === 'serial' || id === 'date' || id === 'subtitle' || id === 'title' || id === 'gym';
}

export const EditModePanel: React.FC<EditModePanelProps> = ({
  layers,
  content,
  activeLayerId,
  onSelectLayer,
  onChangeLayers,
  onChangeContent,
}) => {
  const updateTextLayer = (key: TextLayerKey, patch: Partial<TextLayerStyle>) => {
    onChangeLayers({
      ...layers,
      [key]: { ...layers[key], ...patch },
    });
  };

  const updateDivider = (patch: Partial<DividerLayerStyle>) => {
    onChangeLayers({
      ...layers,
      divider: { ...layers.divider, ...patch },
    });
  };

  const updateGradesStyle = (patch: Partial<GradesLayerStyle>) => {
    onChangeLayers({
      ...layers,
      grades: { ...layers.grades, ...patch },
    });
  };

  const updateGradient = (patch: Partial<GradientLayerStyle>) => {
    onChangeLayers({
      ...layers,
      gradient: { ...layers.gradient, ...patch },
    });
  };

  const updateGradeItem = (id: string, patch: Partial<GradeItem>) => {
    onChangeContent({
      ...content,
      grades: content.grades.map((g) => (g.id === id ? { ...g, ...patch } : g)),
    });
  };

  const addGradeItem = () => {
    const newItem: GradeItem = {
      id: `grade-${Date.now()}`,
      label: '새 난이도',
      color: '#f59e0b',
      count: 1,
      textColor: '#ffffff',
    };
    onChangeContent({
      ...content,
      grades: [...content.grades, newItem],
    });
  };

  const removeGradeItem = (id: string) => {
    onChangeContent({
      ...content,
      grades: content.grades.filter((g) => g.id !== id),
    });
  };

  const moveGradeItem = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= content.grades.length) return;
    const next = [...content.grades];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    onChangeContent({ ...content, grades: next });
  };

  const renderAlignButtons = (value: TextAlign, onChange: (a: TextAlign) => void) => (
    <div className="segmented-control">
      {(['left', 'center', 'right'] as TextAlign[]).map((align) => (
        <button
          key={align}
          type="button"
          className={value === align ? 'active' : ''}
          onClick={() => onChange(align)}
        >
          {align === 'left' ? '왼쪽' : align === 'center' ? '가운데' : '오른쪽'}
        </button>
      ))}
    </div>
  );

  const renderPositionControls = (
    id: DraggableLayerId,
    x: number,
    y: number,
    onChange: (nx: number, ny: number) => void
  ) => (
    <div className="form-grid-2">
      <div className="field">
        <label>X 좌표 ({Math.round(x * 100)}%)</label>
        <input
          type="range"
          min={0}
          max={1}
          step={0.005}
          value={x}
          onChange={(e) => onChange(parseFloat(e.target.value), y)}
          aria-label={`${id} X 좌표`}
        />
      </div>
      <div className="field">
        <label>Y 좌표 ({Math.round(y * 100)}%)</label>
        <input
          type="range"
          min={0}
          max={1}
          step={0.005}
          value={y}
          onChange={(e) => onChange(x, parseFloat(e.target.value))}
          aria-label={`${id} Y 좌표`}
        />
      </div>
    </div>
  );

  return (
    <div className="panel-stack">
      <section className="card">
        <div className="card-header">
          <h2>레이어 선택</h2>
          <span className="hint-text">미리보기에서 드래그로 위치 이동 가능</span>
        </div>
        <div className="layer-tabs">
          {LAYER_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`layer-tab ${activeLayerId === tab.id ? 'active' : ''} ${
                !layers[tab.id].visible ? 'is-hidden-layer' : ''
              }`}
              onClick={() => onSelectLayer(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </section>

      {isTextLayerKey(activeLayerId) && (
        <section className="card">
          {(() => {
            const style = layers[activeLayerId];
            return (
              <>
                <div className="card-header">
                  <h2>{LAYER_TABS.find((t) => t.id === activeLayerId)?.label} 스타일</h2>
                  <label className="toggle-label">
                    <input
                      type="checkbox"
                      checked={style.visible}
                      onChange={(e) =>
                        updateTextLayer(activeLayerId, { visible: e.target.checked })
                      }
                    />
                    <span>표시</span>
                  </label>
                </div>

                {renderPositionControls(activeLayerId, style.x, style.y, (nx, ny) =>
                  updateTextLayer(activeLayerId, { x: nx, y: ny })
                )}

                <div className="field">
                  <label>폰트 종류</label>
                  <select
                    value={style.fontFamily}
                    onChange={(e) =>
                      updateTextLayer(activeLayerId, { fontFamily: e.target.value })
                    }
                  >
                    {FONT_OPTIONS.map((f) => (
                      <option key={f.label} value={f.value}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-grid-2">
                  <div className="field">
                    <label>크기 ({style.fontSize}px)</label>
                    <input
                      type="range"
                      min={16}
                      max={120}
                      step={1}
                      value={style.fontSize}
                      onChange={(e) =>
                        updateTextLayer(activeLayerId, { fontSize: parseInt(e.target.value, 10) })
                      }
                    />
                  </div>
                  <div className="field">
                    <label>굵기 ({style.fontWeight})</label>
                    <select
                      value={style.fontWeight}
                      onChange={(e) =>
                        updateTextLayer(activeLayerId, {
                          fontWeight: parseInt(e.target.value, 10),
                        })
                      }
                    >
                      <option value={400}>Regular (400)</option>
                      <option value={500}>Medium (500)</option>
                      <option value={600}>SemiBold (600)</option>
                      <option value={700}>Bold (700)</option>
                      <option value={800}>ExtraBold (800)</option>
                      <option value={900}>Black (900)</option>
                    </select>
                  </div>
                </div>

                <div className="form-grid-2">
                  <div className="field">
                    <label>글자 색상</label>
                    <div className="color-input-row">
                      <input
                        type="color"
                        value={style.color}
                        onChange={(e) =>
                          updateTextLayer(activeLayerId, { color: e.target.value })
                        }
                      />
                      <span className="mono-code">{style.color}</span>
                    </div>
                  </div>
                  <div className="field">
                    <label>텍스트 정렬</label>
                    {renderAlignButtons(style.align, (align) =>
                      updateTextLayer(activeLayerId, { align })
                    )}
                  </div>
                </div>

                <div className="form-grid-2">
                  <div className="field">
                    <label>자간 ({style.letterSpacing}px)</label>
                    <input
                      type="range"
                      min={-4}
                      max={12}
                      step={0.5}
                      value={style.letterSpacing}
                      onChange={(e) =>
                        updateTextLayer(activeLayerId, {
                          letterSpacing: parseFloat(e.target.value),
                        })
                      }
                    />
                  </div>
                  <div className="field">
                    <label>줄간격 ({style.lineHeight.toFixed(2)})</label>
                    <input
                      type="range"
                      min={1}
                      max={1.8}
                      step={0.05}
                      value={style.lineHeight}
                      onChange={(e) =>
                        updateTextLayer(activeLayerId, {
                          lineHeight: parseFloat(e.target.value),
                        })
                      }
                    />
                  </div>
                </div>

                <div className="divider-subtle" />

                <div className="form-grid-2">
                  <div className="field">
                    <label>라벨 배경색</label>
                    <div className="color-input-row">
                      <input
                        type="color"
                        value={style.backgroundColor}
                        onChange={(e) =>
                          updateTextLayer(activeLayerId, { backgroundColor: e.target.value })
                        }
                      />
                      <span className="mono-code">{style.backgroundColor}</span>
                    </div>
                  </div>
                  <div className="field">
                    <label>배경 불투명도 ({Math.round(style.backgroundOpacity * 100)}%)</label>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.02}
                      value={style.backgroundOpacity}
                      onChange={(e) =>
                        updateTextLayer(activeLayerId, {
                          backgroundOpacity: parseFloat(e.target.value),
                        })
                      }
                    />
                  </div>
                </div>

                <div className="form-grid-3">
                  <div className="field">
                    <label>모서리 ({style.borderRadius}px)</label>
                    <input
                      type="range"
                      min={0}
                      max={60}
                      step={1}
                      value={style.borderRadius}
                      onChange={(e) =>
                        updateTextLayer(activeLayerId, {
                          borderRadius: parseInt(e.target.value, 10),
                        })
                      }
                    />
                  </div>
                  <div className="field">
                    <label>좌우 여백 ({style.paddingX}px)</label>
                    <input
                      type="range"
                      min={0}
                      max={60}
                      step={1}
                      value={style.paddingX}
                      onChange={(e) =>
                        updateTextLayer(activeLayerId, {
                          paddingX: parseInt(e.target.value, 10),
                        })
                      }
                    />
                  </div>
                  <div className="field">
                    <label>상하 여백 ({style.paddingY}px)</label>
                    <input
                      type="range"
                      min={0}
                      max={40}
                      step={1}
                      value={style.paddingY}
                      onChange={(e) =>
                        updateTextLayer(activeLayerId, {
                          paddingY: parseInt(e.target.value, 10),
                        })
                      }
                    />
                  </div>
                </div>

                <label className="toggle-label">
                  <input
                    type="checkbox"
                    checked={style.textShadow}
                    onChange={(e) =>
                      updateTextLayer(activeLayerId, { textShadow: e.target.checked })
                    }
                  />
                  <span>텍스트 그림자 사용</span>
                </label>
              </>
            );
          })()}
        </section>
      )}

      {activeLayerId === 'divider' && (
        <section className="card">
          <div className="card-header">
            <h2>하단 구분선 스타일</h2>
            <label className="toggle-label">
              <input
                type="checkbox"
                checked={layers.divider.visible}
                onChange={(e) => updateDivider({ visible: e.target.checked })}
              />
              <span>표시</span>
            </label>
          </div>

          {renderPositionControls('divider', layers.divider.x, layers.divider.y, (nx, ny) =>
            updateDivider({ x: nx, y: ny })
          )}

          <div className="form-grid-2">
            <div className="field">
              <label>길이 ({Math.round(layers.divider.width * 100)}%)</label>
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.01}
                value={layers.divider.width}
                onChange={(e) => updateDivider({ width: parseFloat(e.target.value) })}
              />
            </div>
            <div className="field">
              <label>두께 ({layers.divider.thickness}px)</label>
              <input
                type="range"
                min={1}
                max={12}
                step={0.5}
                value={layers.divider.thickness}
                onChange={(e) => updateDivider({ thickness: parseFloat(e.target.value) })}
              />
            </div>
          </div>

          <div className="form-grid-2">
            <div className="field">
              <label>색상</label>
              <div className="color-input-row">
                <input
                  type="color"
                  value={layers.divider.color}
                  onChange={(e) => updateDivider({ color: e.target.value })}
                />
                <span className="mono-code">{layers.divider.color}</span>
              </div>
            </div>
            <div className="field">
              <label>불투명도 ({Math.round(layers.divider.opacity * 100)}%)</label>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={layers.divider.opacity}
                onChange={(e) => updateDivider({ opacity: parseFloat(e.target.value) })}
              />
            </div>
          </div>

          <div className="field">
            <label>정렬 기준</label>
            {renderAlignButtons(layers.divider.align, (align) => updateDivider({ align }))}
          </div>
        </section>
      )}

      {activeLayerId === 'grades' && (
        <section className="card">
          <div className="card-header">
            <h2>난이도 원 & 완등 개수 스타일</h2>
            <label className="toggle-label">
              <input
                type="checkbox"
                checked={layers.grades.visible}
                onChange={(e) => updateGradesStyle({ visible: e.target.checked })}
              />
              <span>표시</span>
            </label>
          </div>

          {renderPositionControls('grades', layers.grades.x, layers.grades.y, (nx, ny) =>
            updateGradesStyle({ x: nx, y: ny })
          )}

          <div className="form-grid-2">
            <div className="field">
              <label>정렬 기준</label>
              {renderAlignButtons(layers.grades.align, (align) =>
                updateGradesStyle({ align })
              )}
            </div>
            <div className="field">
              <label>숫자 위치</label>
              <select
                value={layers.grades.countPosition}
                onChange={(e) =>
                  updateGradesStyle({
                    countPosition: e.target.value as GradeCountPosition,
                  })
                }
              >
                <option value="right">원 오른쪽</option>
                <option value="inside">원 내부</option>
                <option value="below">원 아래</option>
              </select>
            </div>
          </div>

          <div className="form-grid-3">
            <div className="field">
              <label>원 크기 ({layers.grades.circleSize}px)</label>
              <input
                type="range"
                min={14}
                max={72}
                step={1}
                value={layers.grades.circleSize}
                onChange={(e) =>
                  updateGradesStyle({ circleSize: parseInt(e.target.value, 10) })
                }
              />
            </div>
            <div className="field">
              <label>간격 ({layers.grades.gap}px)</label>
              <input
                type="range"
                min={4}
                max={60}
                step={1}
                value={layers.grades.gap}
                onChange={(e) => updateGradesStyle({ gap: parseInt(e.target.value, 10) })}
              />
            </div>
            <div className="field">
              <label>글자 크기 ({layers.grades.fontSize}px)</label>
              <input
                type="range"
                min={14}
                max={64}
                step={1}
                value={layers.grades.fontSize}
                onChange={(e) =>
                  updateGradesStyle({ fontSize: parseInt(e.target.value, 10) })
                }
              />
            </div>
          </div>

          <div className="form-grid-2">
            <div className="field">
              <label>숫자 색상</label>
              <div className="color-input-row">
                <input
                  type="color"
                  value={layers.grades.countColor}
                  onChange={(e) => updateGradesStyle({ countColor: e.target.value })}
                />
                <span className="mono-code">{layers.grades.countColor}</span>
              </div>
            </div>
            <div className="field">
              <label>단위 텍스트 (예: 개)</label>
              <input
                type="text"
                value={layers.grades.unitText}
                onChange={(e) => updateGradesStyle({ unitText: e.target.value })}
                placeholder="비워두면 숫자만 표시"
              />
            </div>
          </div>

          <label className="toggle-label">
            <input
              type="checkbox"
              checked={layers.grades.showZero}
              onChange={(e) => updateGradesStyle({ showZero: e.target.checked })}
            />
            <span>0개인 난이도도 표시</span>
          </label>

          <div className="divider-subtle" />

          <div className="card-header">
            <h3>난이도 색상 목록</h3>
            <button type="button" className="btn btn-secondary btn-sm" onClick={addGradeItem}>
              + 색상 추가
            </button>
          </div>

          <div className="grade-edit-list">
            {content.grades.map((g, idx) => (
              <div key={g.id} className="grade-edit-row">
                <input
                  type="color"
                  value={g.color}
                  onChange={(e) => updateGradeItem(g.id, { color: e.target.value })}
                  aria-label={`${g.label} 색상`}
                />
                <input
                  type="text"
                  value={g.label}
                  onChange={(e) => updateGradeItem(g.id, { label: e.target.value })}
                  placeholder="난이도명"
                />
                <div className="btn-row">
                  <button
                    type="button"
                    className="btn btn-ghost btn-xs"
                    disabled={idx === 0}
                    onClick={() => moveGradeItem(idx, -1)}
                    aria-label={`${g.label} 위로`}
                  >
                    ▲
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-xs"
                    disabled={idx === content.grades.length - 1}
                    onClick={() => moveGradeItem(idx, 1)}
                    aria-label={`${g.label} 아래로`}
                  >
                    ▼
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => removeGradeItem(g.id)}
                  >
                    삭제
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {activeLayerId === 'gradient' && (
        <section className="card">
          <div className="card-header">
            <h2>하단 그라데이션 스타일</h2>
            <label className="toggle-label">
              <input
                type="checkbox"
                checked={layers.gradient.visible}
                onChange={(e) => updateGradient({ visible: e.target.checked })}
              />
              <span>표시</span>
            </label>
          </div>

          <div className="form-grid-2">
            <div className="field">
              <label>시작 위치 ({Math.round(layers.gradient.startY * 100)}%)</label>
              <input
                type="range"
                min={0.2}
                max={0.95}
                step={0.01}
                value={layers.gradient.startY}
                onChange={(e) => updateGradient({ startY: parseFloat(e.target.value) })}
              />
            </div>
            <div className="field">
              <label>최대 도달 위치 ({Math.round(layers.gradient.endY * 100)}%)</label>
              <input
                type="range"
                min={0.4}
                max={1}
                step={0.01}
                value={layers.gradient.endY}
                onChange={(e) => updateGradient({ endY: parseFloat(e.target.value) })}
              />
            </div>
          </div>

          <div className="form-grid-2">
            <div className="field">
              <label>그라데이션 색상</label>
              <div className="color-input-row">
                <input
                  type="color"
                  value={layers.gradient.color}
                  onChange={(e) => updateGradient({ color: e.target.value })}
                />
                <span className="mono-code">{layers.gradient.color}</span>
              </div>
            </div>
            <div className="field">
              <label>불투명도 ({Math.round(layers.gradient.opacity * 100)}%)</label>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={layers.gradient.opacity}
                onChange={(e) => updateGradient({ opacity: parseFloat(e.target.value) })}
              />
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
