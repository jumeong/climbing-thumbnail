import { useEffect, useMemo, useState } from 'react';
import { BasicModePanel } from './components/BasicModePanel';
import { EditModePanel } from './components/EditModePanel';
import { ExportSheetModal } from './components/ExportSheetModal';
import { PowerPreviewToolbar } from './components/PreviewToolbar';
import { PreviewCanvas } from './components/PreviewCanvas';
import { PresetManagerModal } from './components/PresetManagerModal';
import { ExportResult, generatePngExport } from './engine/export';
import { useMediaLoader } from './hooks/useMediaLoader';
import {
  clonePreset,
  loadAppState,
  loadPresets,
  saveAppState,
  savePresets,
} from './storage/presetStorage';
import {
  AspectRatio,
  BackgroundTransform,
  DraggableLayerId,
  LayerId,
  OverlayContent,
  OverlayDesignPreset,
  OverlayLayers,
  ResolutionPreset,
} from './types/overlay';

type AppMode = 'basic' | 'edit';

export function App() {
  const initialState = useMemo(() => loadAppState(), []);
  const [presets, setPresets] = useState<OverlayDesignPreset[]>(() => loadPresets());
  const [activePresetId, setActivePresetId] = useState<string>(initialState.activePresetId);
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>(initialState.aspectRatio);
  const [resolution, setResolution] = useState<ResolutionPreset>(initialState.resolution);
  const [content, setContent] = useState<OverlayContent>(initialState.content);

  const activePreset = useMemo(
    () => presets.find((p) => p.id === activePresetId) || presets[0],
    [presets, activePresetId]
  );

  const [layers, setLayers] = useState<OverlayLayers>(() =>
    JSON.parse(JSON.stringify(activePreset.layers)) as OverlayLayers
  );
  const [hasUnsavedDesignChanges, setHasUnsavedDesignChanges] = useState(false);

  const [mode, setMode] = useState<AppMode>('basic');
  const [activeLayerId, setActiveLayerId] = useState<LayerId>('title');
  const [showBackgroundInPreview, setShowBackgroundInPreview] = useState(true);
  const [showSafeArea, setShowSafeArea] = useState(false);
  const [backgroundTransform, setBackgroundTransform] = useState<BackgroundTransform>({
    scale: 1,
    offsetX: 0,
    offsetY: 0,
  });

  const [showPresetModal, setShowPresetModal] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportModalState, setExportModalState] = useState<{
    result: ExportResult;
    isTransparent: boolean;
  } | null>(null);

  const media = useMediaLoader();

  // Persist presets
  useEffect(() => {
    savePresets(presets);
  }, [presets]);

  // Persist working state
  useEffect(() => {
    saveAppState({
      activePresetId,
      aspectRatio,
      resolution,
      content,
    });
  }, [activePresetId, aspectRatio, resolution, content]);

  // Cleanup exported object URL when modal closes
  const closeExportModal = () => {
    if (exportModalState) {
      URL.revokeObjectURL(exportModalState.result.url);
    }
    setExportModalState(null);
  };

  const handleSelectPreset = (id: string) => {
    const found = presets.find((p) => p.id === id);
    if (!found) return;
    setActivePresetId(found.id);
    setLayers(JSON.parse(JSON.stringify(found.layers)) as OverlayLayers);
    setAspectRatio(found.aspectRatio);
    setHasUnsavedDesignChanges(false);
    setShowPresetModal(false);
  };

  const handleChangeLayers = (next: OverlayLayers) => {
    setLayers(next);
    setHasUnsavedDesignChanges(true);
  };

  const handleMoveLayer = (id: DraggableLayerId, x: number, y: number) => {
    setLayers((prev) => ({
      ...prev,
      [id]: {
        ...prev[id],
        x,
        y,
      },
    }));
    setHasUnsavedDesignChanges(true);
  };

  const handleSelectLayerFromCanvas = (id: DraggableLayerId | null) => {
    if (id) setActiveLayerId(id);
  };

  const handleAspectRatioChange = (nextRatio: AspectRatio) => {
    setAspectRatio(nextRatio);
    setShowSafeArea(true);
  };

  const handleSaveCurrentToPreset = () => {
    if (!activePreset || activePreset.isBuiltIn) return;
    const now = new Date().toISOString();
    setPresets((prev) =>
      prev.map((p) =>
        p.id === activePreset.id
          ? {
              ...p,
              aspectRatio,
              layers: JSON.parse(JSON.stringify(layers)) as OverlayLayers,
              updatedAt: now,
            }
          : p
      )
    );
    setHasUnsavedDesignChanges(false);
  };

  const handleCreatePresetFromCurrent = (name: string) => {
    const now = new Date().toISOString();
    const created: OverlayDesignPreset = {
      id: `custom-${Date.now()}`,
      name,
      isBuiltIn: false,
      updatedAt: now,
      aspectRatio,
      layers: JSON.parse(JSON.stringify(layers)) as OverlayLayers,
    };
    setPresets((prev) => [created, ...prev]);
    setActivePresetId(created.id);
    setHasUnsavedDesignChanges(false);
  };

  const handleDuplicatePreset = (id: string) => {
    const source = presets.find((p) => p.id === id);
    if (!source) return;
    const copy = clonePreset(source);
    copy.id = `custom-${Date.now()}`;
    copy.name = `${source.name} (복사본)`;
    copy.isBuiltIn = false;
    copy.updatedAt = new Date().toISOString();
    setPresets((prev) => [copy, ...prev]);
    setActivePresetId(copy.id);
    setLayers(JSON.parse(JSON.stringify(copy.layers)) as OverlayLayers);
    setAspectRatio(copy.aspectRatio);
    setHasUnsavedDesignChanges(false);
  };

  const handleRenamePreset = (id: string, name: string) => {
    setPresets((prev) =>
      prev.map((p) =>
        p.id === id ? { ...p, name, updatedAt: new Date().toISOString() } : p
      )
    );
  };

  const handleDeletePreset = (id: string) => {
    setPresets((prev) => {
      const next = prev.filter((p) => p.id !== id);
      if (activePresetId === id && next.length > 0) {
        setActivePresetId(next[0].id);
        setLayers(JSON.parse(JSON.stringify(next[0].layers)) as OverlayLayers);
        setAspectRatio(next[0].aspectRatio);
        setHasUnsavedDesignChanges(false);
      }
      return next;
    });
  };

  const handleImportPresets = (imported: OverlayDesignPreset[]) => {
    setPresets((prev) => [...imported, ...prev]);
    if (imported[0]) {
      setActivePresetId(imported[0].id);
      setLayers(JSON.parse(JSON.stringify(imported[0].layers)) as OverlayLayers);
      setAspectRatio(imported[0].aspectRatio);
      setHasUnsavedDesignChanges(false);
    }
  };

  const handleExport = async (includeBackground: boolean) => {
    try {
      setIsExporting(true);
      const result = await generatePngExport({
        aspectRatio,
        resolution,
        layers,
        content,
        background: media.source,
        backgroundTransform,
        includeBackground,
      });
      setExportModalState({
        result,
        isTransparent: !includeBackground,
      });
    } catch (err) {
      window.alert(err instanceof Error ? err.message : '이미지 출력에 실패했습니다.');
    } finally {
      setIsExporting(false);
    }
  };

  const selectedDraggableId: DraggableLayerId | null =
    activeLayerId === 'gradient' ? null : activeLayerId;

  return (
    <div className="app-shell">
      <header className="top-bar">
        <div className="brand">
          <span className="brand-dot" />
          <h1>ClimbThumb</h1>
        </div>

        <div className="top-bar-actions">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setShowPresetModal(true)}
          >
            프리셋: {activePreset.name.slice(0, 12)}
            {activePreset.name.length > 12 ? '…' : ''}
            {hasUnsavedDesignChanges ? ' *' : ''}
          </button>

          <div className="mode-switch" role="tablist" aria-label="작업 모드">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'basic'}
              className={mode === 'basic' ? 'active' : ''}
              onClick={() => setMode('basic')}
            >
              사용 모드
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'edit'}
              className={mode === 'edit' ? 'active' : ''}
              onClick={() => setMode('edit')}
            >
              편집 모드
            </button>
          </div>
        </div>
      </header>

      <main className="workspace">
        <section className="preview-column">
          <PowerPreviewToolbar
            aspectRatio={aspectRatio}
            resolution={resolution}
            hasMedia={media.kind !== 'none'}
            showBackground={showBackgroundInPreview}
            showSafeArea={showSafeArea}
            onToggleBackground={() => setShowBackgroundInPreview((v) => !v)}
            onToggleSafeArea={() => setShowSafeArea((v) => !v)}
          />

          <PreviewCanvas
            aspectRatio={aspectRatio}
            layers={layers}
            content={content}
            background={media.source}
            backgroundTransform={backgroundTransform}
            includeBackground={showBackgroundInPreview}
            showSafeArea={showSafeArea}
            isEditMode={mode === 'edit'}
            selectedLayerId={selectedDraggableId}
            frameVersion={media.frameVersion}
            onSelectLayer={handleSelectLayerFromCanvas}
            onMoveLayer={handleMoveLayer}
          />
        </section>

        <section className="controls-column">
          {mode === 'basic' ? (
            <BasicModePanel
              content={content}
              aspectRatio={aspectRatio}
              resolution={resolution}
              media={media}
              backgroundTransform={backgroundTransform}
              isExporting={isExporting}
              onChangeContent={setContent}
              onChangeAspectRatio={handleAspectRatioChange}
              onChangeResolution={setResolution}
              onChangeBackgroundTransform={setBackgroundTransform}
              onExport={handleExport}
            />
          ) : (
            <EditModePanel
              layers={layers}
              content={content}
              activeLayerId={activeLayerId}
              onSelectLayer={setActiveLayerId}
              onChangeLayers={handleChangeLayers}
              onChangeContent={setContent}
            />
          )}
        </section>
      </main>

      {showPresetModal && (
        <PresetManagerModal
          presets={presets}
          activePresetId={activePreset.id}
          hasUnsavedDesignChanges={hasUnsavedDesignChanges}
          onClose={() => setShowPresetModal(false)}
          onSelectPreset={handleSelectPreset}
          onSaveCurrentToPreset={handleSaveCurrentToPreset}
          onCreatePresetFromCurrent={handleCreatePresetFromCurrent}
          onDuplicatePreset={handleDuplicatePreset}
          onRenamePreset={handleRenamePreset}
          onDeletePreset={handleDeletePreset}
          onImportPresets={handleImportPresets}
        />
      )}

      {exportModalState && (
        <ExportSheetModal
          result={exportModalState.result}
          isTransparent={exportModalState.isTransparent}
          onClose={closeExportModal}
        />
      )}
    </div>
  );
}

export default App;
