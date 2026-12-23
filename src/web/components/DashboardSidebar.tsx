import React, { useRef, useState } from 'react';
import type { GisLayer, GisProject, MapThemeId, WorkspaceMode } from '../types/gis';
import {
  ChevronDown,
  ChevronRight,
  Download,
  Eye,
  EyeOff,
  Grid3X3,
  Layers,
  Lock,
  MapPin,
  MousePointer2,
  PenTool,
  Pentagon,
  Ruler,
  Spline,
  Upload,
  X,
  ZoomIn,
} from 'lucide-react';

interface DashboardSidebarProps {
  project: GisProject;
  open: boolean;
  onClose: () => void;
  mode: WorkspaceMode;
  onModeChange: (mode: WorkspaceMode) => void;
  activeLayerId: string | null;
  selectedFeatureId: string | null;
  onSelectActiveLayer: (layerId: string) => void;
  onToggleLayerVisibility: (layerId: string) => void;
  onZoomToLayer: (layerId: string) => void;
  onSelectFeature: (layerId: string, featureId: string) => void;
  mapTheme: MapThemeId;
  onMapThemeChange: (theme: MapThemeId) => void;
  showGrid: boolean;
  onToggleGrid: () => void;
  onExportGeoJson: () => void;
  onImportGeoJson: (fileName: string, content: string) => void;
}

function GeometryIcon({ type, color }: { type: GisLayer['geometryType']; color: string }) {
  if (type === 'Point') return <MapPin className="h-4 w-4 shrink-0" style={{ color }} />;
  if (type === 'LineString') return <Spline className="h-4 w-4 shrink-0" style={{ color }} />;
  return <Pentagon className="h-4 w-4 shrink-0" style={{ color }} />;
}

export const DashboardSidebar: React.FC<DashboardSidebarProps> = ({
  project,
  open,
  onClose,
  mode,
  onModeChange,
  activeLayerId,
  selectedFeatureId,
  onSelectActiveLayer,
  onToggleLayerVisibility,
  onZoomToLayer,
  onSelectFeature,
  mapTheme,
  onMapThemeChange,
  showGrid,
  onToggleGrid,
  onExportGeoJson,
  onImportGeoJson,
}) => {
  const [expandedLayers, setExpandedLayers] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    const pointLayer = project.layers.find((l) => l.geometryType === 'Point');
    if (pointLayer) init[pointLayer.id] = true;
    return init;
  });
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const toggleExpand = (id: string) => {
    setExpandedLayers((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const baseName = file.name.replace(/\.(geo)?json$/i, '');
        onImportGeoJson(baseName, reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const totalFeatures = project.layers.reduce((sum, l) => sum + l.features.length, 0);

  return (
    <>
      {/* Mobile backdrop */}
      {open && (
        <div
          aria-hidden="true"
          onClick={onClose}
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
        />
      )}

      <aside
        aria-label="QField Dashboard and Layer Tree"
        className={`fixed inset-y-14 left-0 z-30 flex w-[300px] shrink-0 flex-col border-r border-neutral-200 bg-white transition-transform duration-200 lg:static lg:inset-auto lg:h-full lg:translate-x-0 dark:border-neutral-800 dark:bg-[#1c1b1f] ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Mode Switcher (Browse / Digitize / Measure) */}
        <div className="border-b border-neutral-200 p-3 dark:border-neutral-800">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
              Field Mode
            </span>
            <button
              type="button"
              aria-label="Close dashboard"
              onClick={onClose}
              className="flex h-7 w-7 items-center justify-center rounded text-neutral-500 hover:bg-neutral-100 lg:hidden dark:text-neutral-400 dark:hover:bg-neutral-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div
            role="tablist"
            aria-label="Workspace mode"
            className="grid grid-cols-3 gap-1 rounded-lg bg-neutral-100 p-1 dark:bg-[#2a2a2e]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'browse'}
              onClick={() => onModeChange('browse')}
              className={`flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                mode === 'browse'
                  ? 'bg-white text-neutral-900 shadow-sm dark:bg-[#3a3a40] dark:text-white'
                  : 'text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-200'
              }`}
            >
              <MousePointer2 className="h-3.5 w-3.5" />
              <span>Browse</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'digitize'}
              onClick={() => onModeChange('digitize')}
              className={`flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                mode === 'digitize'
                  ? 'bg-[#80cc28] text-[#132104] shadow-sm font-semibold'
                  : 'text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-200'
              }`}
            >
              <PenTool className="h-3.5 w-3.5" />
              <span>Digitize</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'measure'}
              onClick={() => onModeChange('measure')}
              className={`flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                mode === 'measure'
                  ? 'bg-white text-neutral-900 shadow-sm dark:bg-[#3a3a40] dark:text-white'
                  : 'text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-200'
              }`}
            >
              <Ruler className="h-3.5 w-3.5" />
              <span>Measure</span>
            </button>
          </div>
        </div>

        {/* Layer Tree */}
        <div className="flex-1 overflow-y-auto px-3 py-3">
          <div className="mb-2 flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-neutral-700 dark:text-neutral-200">
              <Layers className="h-3.5 w-3.5 text-[#5f9e18] dark:text-[#80cc28]" />
              <span>Map Layers</span>
            </div>
            <span className="text-xs text-neutral-500 tabular-nums dark:text-neutral-400">
              {project.layers.length} layers · {totalFeatures} features
            </span>
          </div>

          <ul className="space-y-1.5" aria-label="Map layers">
            {project.layers.map((layer) => {
              const isActive = layer.id === activeLayerId;
              const isExpanded = Boolean(expandedLayers[layer.id]);
              return (
                <li
                  key={layer.id}
                  className={`rounded-lg border transition-colors ${
                    isActive
                      ? 'border-[#80cc28] bg-[#80cc28]/8 dark:border-[#80cc28]/70 dark:bg-[#80cc28]/10'
                      : 'border-neutral-200/80 bg-neutral-50/60 dark:border-neutral-800 dark:bg-[#242428]'
                  }`}
                >
                  <div className="flex items-center gap-1 px-2 py-2">
                    <button
                      type="button"
                      aria-label={`${isExpanded ? 'Collapse' : 'Expand'} features in ${layer.name}`}
                      aria-expanded={isExpanded}
                      onClick={() => toggleExpand(layer.id)}
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded text-neutral-500 hover:bg-neutral-200/70 dark:text-neutral-400 dark:hover:bg-neutral-700"
                    >
                      {isExpanded ? (
                        <ChevronDown className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronRight className="h-3.5 w-3.5" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => onSelectActiveLayer(layer.id)}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left focus-visible:outline-2 focus-visible:outline-[#80cc28]"
                    >
                      <GeometryIcon type={layer.geometryType} color={layer.color} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`truncate text-sm font-medium ${
                              layer.visible
                                ? 'text-neutral-900 dark:text-neutral-100'
                                : 'text-neutral-400 line-through dark:text-neutral-500'
                            }`}
                          >
                            {layer.name}
                          </span>
                          {layer.readOnly && (
                            <Lock
                              aria-label="Read-only layer"
                              className="h-3 w-3 shrink-0 text-neutral-400"
                            />
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 whitespace-nowrap text-[11px] text-neutral-500 tabular-nums dark:text-neutral-400">
                          <span>{layer.geometryType}</span>
                          <span aria-hidden="true">·</span>
                          <span>{layer.features.length}</span>
                          {layer.readOnly && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>Locked</span>
                            </>
                          )}
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      aria-label={`Zoom to ${layer.name}`}
                      title={`Zoom to ${layer.name}`}
                      onClick={() => onZoomToLayer(layer.id)}
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded text-neutral-500 hover:bg-neutral-200/70 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-white"
                    >
                      <ZoomIn className="h-3.5 w-3.5" />
                    </button>

                    <button
                      type="button"
                      aria-label={`${layer.visible ? 'Hide' : 'Show'} ${layer.name}`}
                      aria-pressed={layer.visible}
                      title={layer.visible ? 'Hide layer' : 'Show layer'}
                      onClick={() => onToggleLayerVisibility(layer.id)}
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded transition-colors ${
                        layer.visible
                          ? 'text-neutral-700 hover:bg-neutral-200/70 dark:text-neutral-200 dark:hover:bg-neutral-700'
                          : 'text-neutral-400 hover:bg-neutral-200/70 dark:text-neutral-500 dark:hover:bg-neutral-700'
                      }`}
                    >
                      {layer.visible ? (
                        <Eye className="h-4 w-4" />
                      ) : (
                        <EyeOff className="h-4 w-4" />
                      )}
                    </button>
                  </div>

                  {/* Expanded feature list */}
                  {isExpanded && (
                    <div className="border-t border-neutral-200/70 px-2 py-1.5 dark:border-neutral-700/70">
                      {layer.features.length === 0 ? (
                        <p className="px-2 py-1.5 text-xs text-neutral-500 dark:text-neutral-400">
                          No features in this layer yet.
                        </p>
                      ) : (
                        <ul className="space-y-0.5">
                          {layer.features.map((feat) => {
                            const isSelected = feat.id === selectedFeatureId;
                            const name = String(feat.properties.name ?? feat.id);
                            return (
                              <li key={feat.id}>
                                <button
                                  type="button"
                                  onClick={() => {
                                    onSelectFeature(layer.id, feat.id);
                                    onClose();
                                  }}
                                  className={`flex w-full items-center justify-between rounded px-2 py-1.5 text-left text-xs transition-colors ${
                                    isSelected
                                      ? 'bg-[#80cc28]/20 font-semibold text-neutral-950 dark:text-white'
                                      : 'text-neutral-700 hover:bg-neutral-200/60 dark:text-neutral-300 dark:hover:bg-neutral-700/60'
                                  }`}
                                >
                                  <span className="truncate">{name}</span>
                                  <span className="ml-2 shrink-0 text-[10px] text-neutral-400">
                                    Inspect
                                  </span>
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>

          {/* Map Theme & Display Options */}
          <div className="mt-5 border-t border-neutral-200 pt-4 dark:border-neutral-800">
            <label
              htmlFor="map-theme-select"
              className="mb-1.5 block text-xs font-semibold text-neutral-700 dark:text-neutral-200"
            >
              Map Theme
            </label>
            <select
              id="map-theme-select"
              value={mapTheme}
              onChange={(e) => onMapThemeChange(e.target.value as MapThemeId)}
              className="h-9 w-full rounded-lg border border-neutral-200 bg-white px-2.5 text-xs font-medium text-neutral-800 focus:border-[#80cc28] focus:outline-none dark:border-neutral-700 dark:bg-[#26262a] dark:text-neutral-100"
            >
              <option value="field-survey">Field Survey (Balanced)</option>
              <option value="topo-relief">Topographic Relief</option>
              <option value="high-contrast">High Contrast Sunlight</option>
            </select>

            <button
              type="button"
              aria-pressed={showGrid}
              onClick={onToggleGrid}
              className="mt-2.5 flex w-full items-center justify-between rounded-lg border border-neutral-200 px-2.5 py-2 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-50 dark:border-neutral-700 dark:text-neutral-200 dark:hover:bg-neutral-800"
            >
              <span className="flex items-center gap-2">
                <Grid3X3 className="h-3.5 w-3.5 text-neutral-500" />
                Coordinate Graticule
              </span>
              <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                {showGrid ? 'On' : 'Off'}
              </span>
            </button>
          </div>
        </div>

        {/* Footer: GeoJSON Import / Export */}
        <div className="border-t border-neutral-200 p-3 dark:border-neutral-800">
          <input
            ref={fileInputRef}
            type="file"
            accept=".geojson,.json,application/geo+json,application/json"
            onChange={handleFileChange}
            className="hidden"
          />
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex h-9 items-center justify-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-2 text-[11px] font-medium text-neutral-700 whitespace-nowrap transition-colors hover:bg-neutral-50 dark:border-neutral-700 dark:bg-[#26262a] dark:text-neutral-200 dark:hover:bg-neutral-800"
            >
              <Upload className="h-3.5 w-3.5 shrink-0" />
              <span>Import GeoJSON</span>
            </button>
            <button
              type="button"
              onClick={onExportGeoJson}
              className="flex h-9 items-center justify-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-2 text-[11px] font-medium text-neutral-700 whitespace-nowrap transition-colors hover:bg-neutral-50 dark:border-neutral-700 dark:bg-[#26262a] dark:text-neutral-200 dark:hover:bg-neutral-800"
            >
              <Download className="h-3.5 w-3.5 shrink-0" />
              <span>Export GeoJSON</span>
            </button>
          </div>
        </div>
      </aside>
    </>
  );
};
