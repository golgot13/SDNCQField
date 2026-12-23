import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  Coordinate,
  GisFeature,
  GisProject,
  GnssPosition,
  LocatorResult,
  MapThemeId,
  MapViewport,
  SpatialBookmark,
  WorkspaceMode,
} from './types/gis';
import {
  computeBoundsCenterAndZoom,
  computeFeatureCentroid,
  exportProjectToGeoJSON,
  importGeoJSONToLayer,
} from './utils/gisMath';
import {
  loadActiveProjectId,
  loadPreferences,
  loadProjects,
  resetAllProjects,
  saveActiveProjectId,
  savePreferences,
  saveProjects,
} from './utils/storage';
import { TopBar } from './components/TopBar';
import { DashboardSidebar } from './components/DashboardSidebar';
import { MapCanvas } from './components/MapCanvas';
import { FeatureInspector } from './components/FeatureInspector';
import {
  BookmarksPanel,
  DigitizingHud,
  GnssPanel,
  MeasureHud,
} from './components/ToolsPanels';
import { ProjectsModal } from './components/ProjectsModal';

export const App: React.FC = () => {
  const [projects, setProjects] = useState<GisProject[]>(() => loadProjects());
  const [activeProjectId, setActiveProjectId] = useState<string>(() =>
    loadActiveProjectId(loadProjects())
  );
  const [prefs, setPrefs] = useState(() => loadPreferences());

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) ?? projects[0],
    [projects, activeProjectId]
  );

  const [viewport, setViewport] = useState<MapViewport>(() => ({
    center: activeProject.defaultCenter,
    zoom: activeProject.defaultZoom,
    width: 1000,
    height: 700,
  }));

  const [mode, setMode] = useState<WorkspaceMode>('browse');
  const [activeLayerId, setActiveLayerId] = useState<string | null>(() => {
    const editablePoint = activeProject.layers.find(
      (l) => !l.readOnly && l.geometryType === 'Point'
    );
    return editablePoint?.id ?? activeProject.layers[0]?.id ?? null;
  });

  const [selectedRef, setSelectedRef] = useState<{
    layerId: string;
    featureId: string;
  } | null>(null);
  const [draftVertices, setDraftVertices] = useState<Coordinate[]>([]);
  const [creatingFeatureCoords, setCreatingFeatureCoords] = useState<Coordinate[] | null>(
    null
  );
  const [measureVertices, setMeasureVertices] = useState<Coordinate[]>([]);

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [projectsModalOpen, setProjectsModalOpen] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('screen') === 'welcome' && params.get('autostart') !== '1';
  });
  const [bookmarksOpen, setBookmarksOpen] = useState(false);
  const [gnssOpen, setGnssOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [gnss, setGnss] = useState<GnssPosition>(() => ({
    active: false,
    coordinate: activeProject.defaultCenter,
    altitudeMeters: 642.4,
    horizontalAccuracyMeters: 1.4,
    hdop: 0.85,
    satellitesUsed: 14,
    satellitesInView: 19,
    speedMps: 0.0,
    headingDeg: 42,
    fixQuality: 'RTK Fixed',
    tracking: false,
    trackPoints: [],
  }));

  // Sync dark mode class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', prefs.darkMode);
    savePreferences(prefs);
  }, [prefs]);

  // Persist projects & activeProjectId
  useEffect(() => {
    saveProjects(projects);
  }, [projects]);

  useEffect(() => {
    saveActiveProjectId(activeProjectId);
  }, [activeProjectId]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Simulated field GNSS drift & track point logging
  useEffect(() => {
    if (!gnss.active) return;
    const timer = window.setInterval(() => {
      setGnss((prev) => {
        if (!prev.active) return prev;
        const step = prev.tracking ? 0.00018 : 0.000015;
        const headingRad = (prev.headingDeg * Math.PI) / 180;
        const nextLon = prev.coordinate[0] + Math.sin(headingRad) * step;
        const nextLat = prev.coordinate[1] + Math.cos(headingRad) * step * 0.72;
        const nextCoord: Coordinate = [nextLon, nextLat];
        return {
          ...prev,
          coordinate: nextCoord,
          headingDeg: (prev.headingDeg + (prev.tracking ? 9 : 2)) % 360,
          altitudeMeters: prev.altitudeMeters + (Math.random() - 0.5) * 0.3,
          horizontalAccuracyMeters: Math.max(
            0.8,
            Math.min(2.6, prev.horizontalAccuracyMeters + (Math.random() - 0.5) * 0.15)
          ),
          speedMps: prev.tracking ? 1.3 : 0.1,
          trackPoints: prev.tracking
            ? [...prev.trackPoints, nextCoord]
            : prev.trackPoints,
        };
      });
    }, 1400);
    return () => window.clearInterval(timer);
  }, [gnss.active]);

  const updateActiveProject = useCallback(
    (updater: (project: GisProject) => GisProject) => {
      setProjects((prev) =>
        prev.map((p) => (p.id === activeProject.id ? updater(p) : p))
      );
    },
    [activeProject.id]
  );

  const handleSelectProject = (projectId: string) => {
    const nextProj = projects.find((p) => p.id === projectId);
    if (!nextProj) return;
    setActiveProjectId(projectId);
    setViewport((prev) => ({
      ...prev,
      center: nextProj.defaultCenter,
      zoom: nextProj.defaultZoom,
    }));
    const defaultLayer =
      nextProj.layers.find((l) => !l.readOnly && l.geometryType === 'Point') ??
      nextProj.layers.find((l) => !l.readOnly) ??
      nextProj.layers[0];
    setActiveLayerId(defaultLayer?.id ?? null);
    setSelectedRef(null);
    setDraftVertices([]);
    setCreatingFeatureCoords(null);
    setMeasureVertices([]);
    setMode('browse');
    setGnss((prev) => ({
      ...prev,
      coordinate: nextProj.defaultCenter,
      tracking: false,
      trackPoints: [],
    }));
    showToast(`Opened "${nextProj.title}"`);
  };

  const handleModeChange = (nextMode: WorkspaceMode) => {
    setMode(nextMode);
    setDraftVertices([]);
    setCreatingFeatureCoords(null);
    if (nextMode !== 'measure') {
      setMeasureVertices([]);
    }
    if (nextMode === 'digitize') {
      setSelectedRef(null);
      const current = activeProject.layers.find((l) => l.id === activeLayerId);
      if (!current || current.readOnly) {
        const editable = activeProject.layers.find((l) => !l.readOnly);
        if (editable) setActiveLayerId(editable.id);
      }
    }
  };

  const activeLayer = useMemo(
    () => activeProject.layers.find((l) => l.id === activeLayerId) ?? null,
    [activeProject.layers, activeLayerId]
  );

  const selectedLayerAndFeature = useMemo(() => {
    if (!selectedRef) return null;
    const layer = activeProject.layers.find((l) => l.id === selectedRef.layerId);
    if (!layer) return null;
    const feature = layer.features.find((f) => f.id === selectedRef.featureId);
    if (!feature) return null;
    return { layer, feature };
  }, [activeProject.layers, selectedRef]);

  const handleAddDraftVertex = (coord: Coordinate) => {
    if (!activeLayer) return;
    if (activeLayer.readOnly) {
      showToast(`"${activeLayer.name}" is read-only. Select an editable layer.`);
      return;
    }
    if (activeLayer.geometryType === 'Point') {
      setDraftVertices([coord]);
      setCreatingFeatureCoords([coord]);
      return;
    }
    setDraftVertices((prev) => [...prev, coord]);
  };

  const handleFinishDraftGeometry = () => {
    if (!activeLayer) return;
    const minPts = activeLayer.geometryType === 'Polygon' ? 3 : 2;
    if (draftVertices.length < minPts) return;
    setCreatingFeatureCoords(draftVertices);
  };

  const handleSaveFeature = (properties: Record<string, string | number | boolean>) => {
    const now = new Date().toISOString();

    if (creatingFeatureCoords && activeLayer) {
      const newId = `feat-${Date.now()}`;
      const newFeature: GisFeature = {
        id: newId,
        layerId: activeLayer.id,
        geometryType: activeLayer.geometryType,
        coordinates: creatingFeatureCoords,
        properties,
        createdAt: now,
        updatedAt: now,
      };

      updateActiveProject((proj) => ({
        ...proj,
        lastModified: now,
        layers: proj.layers.map((l) =>
          l.id === activeLayer.id
            ? { ...l, visible: true, features: [newFeature, ...l.features] }
            : l
        ),
      }));

      setCreatingFeatureCoords(null);
      setDraftVertices([]);
      setSelectedRef({ layerId: activeLayer.id, featureId: newId });
      setMode('browse');
      showToast(`Saved "${String(properties.name ?? 'new feature')}" to ${activeLayer.name}`);
      return;
    }

    if (selectedLayerAndFeature) {
      const { layer, feature } = selectedLayerAndFeature;
      updateActiveProject((proj) => ({
        ...proj,
        lastModified: now,
        layers: proj.layers.map((l) =>
          l.id === layer.id
            ? {
                ...l,
                features: l.features.map((f) =>
                  f.id === feature.id
                    ? { ...f, properties, updatedAt: now }
                    : f
                ),
              }
            : l
        ),
      }));
      showToast(`Updated "${String(properties.name ?? feature.id)}"`);
    }
  };

  const handleDeleteFeature = (layerId: string, featureId: string) => {
    updateActiveProject((proj) => ({
      ...proj,
      lastModified: new Date().toISOString(),
      layers: proj.layers.map((l) =>
        l.id === layerId
          ? { ...l, features: l.features.filter((f) => f.id !== featureId) }
          : l
      ),
    }));
    setSelectedRef(null);
    showToast('Feature removed from layer');
  };

  const handleToggleLayerVisibility = (layerId: string) => {
    updateActiveProject((proj) => ({
      ...proj,
      layers: proj.layers.map((l) =>
        l.id === layerId ? { ...l, visible: !l.visible } : l
      ),
    }));
  };

  const handleZoomToCoords = (coords: Coordinate[]) => {
    const fitted = computeBoundsCenterAndZoom(coords, viewport.width, viewport.height);
    if (fitted) {
      setViewport((prev) => ({ ...prev, center: fitted.center, zoom: fitted.zoom }));
    }
  };

  const handleZoomToProject = () => {
    const allCoords = activeProject.layers
      .filter((l) => l.visible)
      .flatMap((l) => l.features.flatMap((f) => f.coordinates));
    if (allCoords.length > 0) {
      handleZoomToCoords(allCoords);
    } else {
      setViewport((prev) => ({
        ...prev,
        center: activeProject.defaultCenter,
        zoom: activeProject.defaultZoom,
      }));
    }
  };

  const handleZoomToLayer = (layerId: string) => {
    const layer = activeProject.layers.find((l) => l.id === layerId);
    if (!layer) return;
    const coords = layer.features.flatMap((f) => f.coordinates);
    if (coords.length > 0) handleZoomToCoords(coords);
  };

  const handleSelectLocatorResult = (result: LocatorResult) => {
    setViewport((prev) => ({
      ...prev,
      center: result.coordinate,
      zoom: result.zoom ?? Math.max(prev.zoom, 16),
    }));
    if (result.kind === 'feature' && result.layerId && result.featureId) {
      setMode('browse');
      setSelectedRef({ layerId: result.layerId, featureId: result.featureId });
    }
  };

  const handleAddBookmark = (name: string, group: string, color: string) => {
    const bm: SpatialBookmark = {
      id: `bm-${Date.now()}`,
      name,
      group,
      color,
      center: viewport.center,
      zoom: viewport.zoom,
      createdAt: new Date().toISOString(),
    };
    updateActiveProject((proj) => ({
      ...proj,
      bookmarks: [bm, ...proj.bookmarks],
    }));
    showToast(`Saved bookmark "${name}"`);
  };

  const handleDeleteBookmark = (id: string) => {
    updateActiveProject((proj) => ({
      ...proj,
      bookmarks: proj.bookmarks.filter((b) => b.id !== id),
    }));
  };

  const handleToggleGnssTracking = () => {
    if (!gnss.tracking) {
      setGnss((prev) => ({
        ...prev,
        tracking: true,
        trackPoints: [prev.coordinate],
      }));
      showToast('Started GNSS track recording');
      return;
    }

    // Save recorded track into the first editable LineString layer (or create a Track layer)
    const pts = gnss.trackPoints;
    setGnss((prev) => ({ ...prev, tracking: false, trackPoints: [] }));

    if (pts.length < 2) {
      showToast('Track too short to save (wait a moment for GPS fixes)');
      return;
    }

    const now = new Date().toISOString();
    const trackName = `GNSS Track ${new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    })}`;

    updateActiveProject((proj) => {
      const lineLayer = proj.layers.find(
        (l) => !l.readOnly && l.geometryType === 'LineString'
      );
      if (lineLayer) {
        const feat: GisFeature = {
          id: `trk-${Date.now()}`,
          layerId: lineLayer.id,
          geometryType: 'LineString',
          coordinates: pts,
          properties: {
            name: trackName,
            notes: `Recorded via GNSS (${pts.length} fixes).`,
          },
          createdAt: now,
          updatedAt: now,
        };
        return {
          ...proj,
          lastModified: now,
          layers: proj.layers.map((l) =>
            l.id === lineLayer.id
              ? { ...l, visible: true, features: [feat, ...l.features] }
              : l
          ),
        };
      }
      const newLayerId = `tracks-${Date.now()}`;
      return {
        ...proj,
        lastModified: now,
        layers: [
          ...proj.layers,
          {
            id: newLayerId,
            name: 'GNSS Tracks',
            geometryType: 'LineString',
            visible: true,
            readOnly: false,
            opacity: 0.95,
            color: '#2374b5',
            strokeColor: '#164d7a',
            fields: [
              { key: 'name', label: 'Track Name', type: 'text', required: true },
              { key: 'notes', label: 'Notes', type: 'textarea' },
            ],
            features: [
              {
                id: `trk-${Date.now()}`,
                layerId: newLayerId,
                geometryType: 'LineString',
                coordinates: pts,
                properties: { name: trackName, notes: `Recorded ${pts.length} fixes.` },
                createdAt: now,
                updatedAt: now,
              },
            ],
          },
        ],
      };
    });
    showToast(`Saved "${trackName}"`);
  };

  const handleExportGeoJson = () => {
    const geojson = exportProjectToGeoJSON(activeProject);
    const blob = new Blob([geojson], { type: 'application/geo+json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeProject.id}.geojson`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast(`Exported ${activeProject.id}.geojson`);
  };

  const handleImportGeoJson = (name: string, content: string) => {
    const result = importGeoJSONToLayer(content, name);
    if (result.error || !result.layer) {
      showToast(result.error ?? 'Failed to import GeoJSON');
      return;
    }
    const newLayer = result.layer;
    updateActiveProject((proj) => ({
      ...proj,
      lastModified: new Date().toISOString(),
      layers: [...proj.layers, newLayer],
    }));
    setActiveLayerId(newLayer.id);
    const coords = newLayer.features.flatMap((f) => f.coordinates);
    if (coords.length > 0) handleZoomToCoords(coords);
    showToast(`Imported "${newLayer.name}" (${newLayer.features.length} features)`);
  };

  const handleResetSamples = () => {
    const fresh = resetAllProjects();
    setProjects(fresh);
    setActiveProjectId(fresh[0].id);
    setViewport((prev) => ({
      ...prev,
      center: fresh[0].defaultCenter,
      zoom: fresh[0].defaultZoom,
    }));
    setSelectedRef(null);
    setDraftVertices([]);
    setCreatingFeatureCoords(null);
    setMeasureVertices([]);
    setMode('browse');
    showToast('Restored default QField sample projects');
  };

  const inspectorLayer = creatingFeatureCoords
    ? activeLayer
    : selectedLayerAndFeature?.layer ?? null;

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#f8f9fa] text-[#1c1b1f] dark:bg-[#1c1b1f] dark:text-[#e6e1e5]">
      <TopBar
        project={activeProject}
        darkMode={prefs.darkMode}
        gnssActive={gnss.active}
        bookmarksOpen={bookmarksOpen}
        gnssOpen={gnssOpen}
        onToggleSidebar={() => setSidebarOpen((v) => !v)}
        onOpenProjects={() => setProjectsModalOpen(true)}
        onToggleDarkMode={() =>
          setPrefs((prev) => ({ ...prev, darkMode: !prev.darkMode }))
        }
        onToggleBookmarks={() => {
          setBookmarksOpen((v) => !v);
          setGnssOpen(false);
        }}
        onToggleGnssPanel={() => {
          setGnssOpen((v) => !v);
          setBookmarksOpen(false);
        }}
        onSelectLocatorResult={handleSelectLocatorResult}
      />

      <main className="relative flex min-h-0 flex-1 overflow-hidden">
        <DashboardSidebar
          project={activeProject}
          open={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          mode={mode}
          onModeChange={handleModeChange}
          activeLayerId={activeLayerId}
          selectedFeatureId={selectedRef?.featureId ?? null}
          onSelectActiveLayer={(id) => {
            setActiveLayerId(id);
            setDraftVertices([]);
            setCreatingFeatureCoords(null);
          }}
          onToggleLayerVisibility={handleToggleLayerVisibility}
          onZoomToLayer={handleZoomToLayer}
          onSelectFeature={(layerId, featureId) => {
            setMode('browse');
            setCreatingFeatureCoords(null);
            setSelectedRef({ layerId, featureId });
            const layer = activeProject.layers.find((l) => l.id === layerId);
            const feat = layer?.features.find((f) => f.id === featureId);
            if (feat) {
              setViewport((prev) => ({
                ...prev,
                center: computeFeatureCentroid(feat),
                zoom: Math.max(prev.zoom, 16),
              }));
            }
          }}
          mapTheme={activeProject.mapTheme}
          onMapThemeChange={(theme: MapThemeId) =>
            updateActiveProject((proj) => ({ ...proj, mapTheme: theme }))
          }
          showGrid={prefs.showGrid}
          onToggleGrid={() =>
            setPrefs((prev) => ({ ...prev, showGrid: !prev.showGrid }))
          }
          onExportGeoJson={handleExportGeoJson}
          onImportGeoJson={handleImportGeoJson}
        />

        <div className="relative flex min-w-0 flex-1 overflow-hidden">
          <MapCanvas
            layers={activeProject.layers}
            viewport={viewport}
            onViewportChange={setViewport}
            mode={mode}
            activeLayerId={activeLayerId}
            selectedFeatureId={selectedRef?.featureId ?? null}
            draftVertices={draftVertices}
            measureVertices={measureVertices}
            gnss={gnss}
            mapTheme={activeProject.mapTheme}
            darkMode={prefs.darkMode}
            showGrid={prefs.showGrid}
            coordFormat={prefs.coordFormat}
            onSelectFeature={(layerId, featureId) => {
              setCreatingFeatureCoords(null);
              setSelectedRef({ layerId, featureId });
            }}
            onClearSelection={() => setSelectedRef(null)}
            onAddDraftVertex={handleAddDraftVertex}
            onAddMeasureVertex={(coord) =>
              setMeasureVertices((prev) => [...prev, coord])
            }
            onZoomToProject={handleZoomToProject}
            onToggleCoordFormat={() =>
              setPrefs((prev) => ({
                ...prev,
                coordFormat: prev.coordFormat === 'DD' ? 'DMS' : 'DD',
              }))
            }
          />

          {/* Floating GNSS Positioning Panel */}
          {gnssOpen && (
            <GnssPanel
              gnss={gnss}
              coordFormat={prefs.coordFormat}
              onToggleActive={() =>
                setGnss((prev) => ({
                  ...prev,
                  active: !prev.active,
                  coordinate: prev.active ? prev.coordinate : viewport.center,
                  tracking: false,
                  trackPoints: [],
                }))
              }
              onCenterOnGnss={() =>
                setViewport((prev) => ({
                  ...prev,
                  center: gnss.coordinate,
                  zoom: Math.max(prev.zoom, 16),
                }))
              }
              onToggleTracking={handleToggleGnssTracking}
              onClose={() => setGnssOpen(false)}
            />
          )}

          {/* Floating Spatial Bookmarks Panel */}
          {bookmarksOpen && (
            <BookmarksPanel
              bookmarks={activeProject.bookmarks}
              onAddBookmark={handleAddBookmark}
              onJumpToBookmark={(bm) => {
                setViewport((prev) => ({
                  ...prev,
                  center: bm.center,
                  zoom: bm.zoom,
                }));
              }}
              onDeleteBookmark={handleDeleteBookmark}
              onClose={() => setBookmarksOpen(false)}
            />
          )}

          {/* Floating Digitizing HUD */}
          {mode === 'digitize' && !creatingFeatureCoords && (
            <DigitizingHud
              activeLayer={activeLayer}
              vertices={draftVertices}
              onAddAtCrosshair={() => handleAddDraftVertex(viewport.center)}
              onUndoVertex={() =>
                setDraftVertices((prev) => prev.slice(0, -1))
              }
              onFinish={handleFinishDraftGeometry}
              onCancel={() => {
                setDraftVertices([]);
                setMode('browse');
              }}
            />
          )}

          {/* Floating Measuring Tool HUD */}
          {mode === 'measure' && (
            <MeasureHud
              vertices={measureVertices}
              onAddAtCrosshair={() =>
                setMeasureVertices((prev) => [...prev, viewport.center])
              }
              onUndo={() => setMeasureVertices((prev) => prev.slice(0, -1))}
              onClear={() => setMeasureVertices([])}
              onClose={() => {
                setMeasureVertices([]);
                setMode('browse');
              }}
            />
          )}

          {/* Transient Toast Feedback */}
          {toast && (
            <div
              role="status"
              aria-live="polite"
              className="pointer-events-none absolute bottom-16 left-1/2 z-40 -translate-x-1/2 rounded-lg bg-neutral-900/92 px-3.5 py-2 text-xs font-medium text-white shadow-lg dark:bg-white/95 dark:text-neutral-900"
            >
              {toast}
            </div>
          )}
        </div>

        {/* Right-side Feature Attribute Inspector / Creation Form */}
        {inspectorLayer && (creatingFeatureCoords || selectedLayerAndFeature) && (
          <FeatureInspector
            layer={inspectorLayer}
            feature={creatingFeatureCoords ? null : selectedLayerAndFeature?.feature ?? null}
            draftCoordinates={creatingFeatureCoords}
            isCreating={Boolean(creatingFeatureCoords)}
            coordFormat={prefs.coordFormat}
            onClose={() => {
              setCreatingFeatureCoords(null);
              setDraftVertices([]);
              setSelectedRef(null);
            }}
            onSave={handleSaveFeature}
            onDelete={handleDeleteFeature}
            onZoomToFeature={(feat) => handleZoomToCoords(feat.coordinates)}
          />
        )}
      </main>

      <ProjectsModal
        open={projectsModalOpen}
        projects={projects}
        activeProjectId={activeProject.id}
        onSelectProject={handleSelectProject}
        onResetSamples={handleResetSamples}
        onClose={() => setProjectsModalOpen(false)}
      />
    </div>
  );
};
