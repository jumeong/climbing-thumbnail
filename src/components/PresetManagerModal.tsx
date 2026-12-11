import React, { useRef, useState } from 'react';
import {
  exportAllPresetsJson,
  exportPresetJson,
  parseImportedPresetsJson,
} from '../storage/presetStorage';
import { OverlayDesignPreset } from '../types/overlay';

interface PresetManagerModalProps {
  presets: OverlayDesignPreset[];
  activePresetId: string;
  hasUnsavedDesignChanges: boolean;
  onClose: () => void;
  onSelectPreset: (id: string) => void;
  onSaveCurrentToPreset: () => void;
  onCreatePresetFromCurrent: (name: string) => void;
  onDuplicatePreset: (id: string) => void;
  onRenamePreset: (id: string, name: string) => void;
  onDeletePreset: (id: string) => void;
  onImportPresets: (imported: OverlayDesignPreset[]) => void;
}

export const PresetManagerModal: React.FC<PresetManagerModalProps> = ({
  presets,
  activePresetId,
  hasUnsavedDesignChanges,
  onClose,
  onSelectPreset,
  onSaveCurrentToPreset,
  onCreatePresetFromCurrent,
  onDuplicatePreset,
  onRenamePreset,
  onDeletePreset,
  onImportPresets,
}) => {
  const [newName, setNewName] = useState('');
  const [jsonInput, setJsonInput] = useState('');
  const [showJsonImport, setShowJsonImport] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activePreset = presets.find((p) => p.id === activePresetId);

  const downloadJson = (filename: string, content: string) => {
    const blob = new Blob([content], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    onCreatePresetFromCurrent(trimmed);
    setNewName('');
  };

  const handleImportText = () => {
    try {
      setError(null);
      const imported = parseImportedPresetsJson(jsonInput);
      onImportPresets(imported);
      setJsonInput('');
      setShowJsonImport(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'JSON 파싱 오류');
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      setError(null);
      const text = await file.text();
      const imported = parseImportedPresetsJson(text);
      onImportPresets(imported);
    } catch (err) {
      setError(err instanceof Error ? err.message : '파일을 읽을 수 없습니다.');
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>프리셋 관리</h2>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            닫기
          </button>
        </div>

        <div className="modal-body">
          {hasUnsavedDesignChanges && activePreset && !activePreset.isBuiltIn && (
            <div className="banner-info">
              <span>현재 편집 중인 디자인 변경사항이 있습니다.</span>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={onSaveCurrentToPreset}
              >
                &ldquo;{activePreset.name}&rdquo;에 덮어쓰기
              </button>
            </div>
          )}

          <form className="preset-create-row" onSubmit={handleCreate}>
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="현재 디자인을 새 프리셋 이름으로 저장..."
            />
            <button type="submit" className="btn btn-primary btn-sm" disabled={!newName.trim()}>
              새로 저장
            </button>
          </form>

          <div className="preset-list">
            {presets.map((preset) => {
              const isActive = preset.id === activePresetId;
              return (
                <div
                  key={preset.id}
                  className={`preset-item ${isActive ? 'active' : ''}`}
                >
                  <button
                    type="button"
                    className="preset-item-main"
                    onClick={() => onSelectPreset(preset.id)}
                  >
                    <div className="preset-title-row">
                      <strong>{preset.name}</strong>
                      {preset.isBuiltIn && <span className="badge-tag">기본</span>}
                      <span className="badge-tag">{preset.aspectRatio}</span>
                    </div>
                    {preset.description && (
                      <p className="preset-desc">{preset.description}</p>
                    )}
                  </button>

                  <div className="preset-item-actions">
                    <button
                      type="button"
                      className="btn btn-ghost btn-xs"
                      onClick={() => onDuplicatePreset(preset.id)}
                    >
                      복제
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-xs"
                      onClick={() =>
                        downloadJson(
                          `${preset.id}.json`,
                          exportPresetJson(preset)
                        )
                      }
                    >
                      JSON
                    </button>
                    {!preset.isBuiltIn && (
                      <>
                        <button
                          type="button"
                          className="btn btn-ghost btn-xs"
                          onClick={() => {
                            const next = window.prompt('새 프리셋 이름', preset.name);
                            if (next && next.trim()) onRenamePreset(preset.id, next.trim());
                          }}
                        >
                          이름변경
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-xs text-danger"
                          onClick={() => onDeletePreset(preset.id)}
                        >
                          삭제
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="divider-subtle" />

          <div className="btn-row wrap">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() =>
                downloadJson('climbing-presets.json', exportAllPresetsJson(presets))
              }
            >
              전체 JSON 내보내기
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => fileInputRef.current?.click()}
            >
              JSON 파일 가져오기
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setShowJsonImport((v) => !v)}
            >
              JSON 텍스트 붙여넣기
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={handleImportFile}
            />
          </div>

          {error && <p className="error-text">{error}</p>}

          {showJsonImport && (
            <div className="json-import-box">
              <textarea
                rows={5}
                value={jsonInput}
                onChange={(e) => setJsonInput(e.target.value)}
                placeholder="프리셋 JSON을 여기에 붙여넣으세요..."
              />
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={handleImportText}
                disabled={!jsonInput.trim()}
              >
                가져오기 적용
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
