import React, { useState } from 'react';
import type {
  Coordinate,
  CoordinateFormat,
  GisLayer,
  GnssPosition,
  SpatialBookmark,
} from '../types/gis';
import {
  formatArea,
  formatCoordinate,
  formatDistance,
  lineLengthMeters,
  polygonAreaSqMeters,
  polygonPerimeterMeters,
} from '../utils/gisMath';
import {
  Bookmark,
  Check,
  Crosshair,
  LocateFixed,
  Navigation,
  Plus,
  Radio,
  Ruler,
  Square,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';

interface DigitizingHudProps {
  activeLayer: GisLayer | null;
  vertices: Coordinate[];
  onAddAtCrosshair: () => void;
  onUndoVertex: () => void;
  onFinish: () => void;
  onCancel: () => void;
}

export const DigitizingHud: React.FC<DigitizingHudProps> = ({
  activeLayer,
  vertices,
  onAddAtCrosshair,
  onUndoVertex,
  onFinish,
  onCancel,
}) => {
  if (!activeLayer) return null;

  const minVertices =
    activeLayer.geometryType === 'Point'
      ? 1
      : activeLayer.geometryType === 'LineString'
      ? 2
      : 3;

  const canFinish = vertices.length >= minVertices;

  return (
    <div
      role="region"
      aria-label="Digitizing toolbar"
      className="absolute bottom-16 right-4 z-20 w-72 rounded-xl border border-neutral-200 bg-white/95 p-3 shadow-lg backdrop-blur-sm dark:border-neutral-700 dark:bg-[#232327]/95"
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-xs font-semibold text-neutral-900 dark:text-white">
            Digitizing: {activeLayer.name}
          </div>
          <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
            {activeLayer.readOnly
              ? 'Read-only layer — pick an editable layer'
              : activeLayer.geometryType === 'Point'
              ? 'Click map or place at crosshair'
              : `${vertices.length} vertices · need at least ${minVertices}`}
          </div>
        </div>
        <button
          type="button"
          aria-label="Exit digitizing mode"
          onClick={onCancel}
          className="flex h-7 w-7 items-center justify-center rounded text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-700"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {!activeLayer.readOnly && (
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onAddAtCrosshair}
            className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#80cc28] px-3 text-xs font-semibold text-[#132104] whitespace-nowrap hover:bg-[#71b920]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>
              {activeLayer.geometryType === 'Point' ? 'Add Point' : 'Add Vertex'}
            </span>
          </button>

          {activeLayer.geometryType !== 'Point' && (
            <>
              <button
                type="button"
                aria-label="Undo last vertex"
                disabled={vertices.length === 0}
                onClick={onUndoVertex}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-neutral-200 text-neutral-700 hover:bg-neutral-100 disabled:opacity-40 dark:border-neutral-700 dark:text-neutral-200 dark:hover:bg-neutral-700"
              >
                <Undo2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Finish geometry"
                disabled={!canFinish}
                onClick={onFinish}
                className="flex h-9 items-center justify-center gap-1 rounded-lg bg-neutral-900 px-3 text-xs font-semibold text-white hover:bg-neutral-800 disabled:opacity-40 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200"
              >
                <Check className="h-3.5 w-3.5" />
                <span>Finish</span>
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
};

interface MeasureHudProps {
  vertices: Coordinate[];
  onAddAtCrosshair: () => void;
  onUndo: () => void;
  onClear: () => void;
  onClose: () => void;
}

export const MeasureHud: React.FC<MeasureHudProps> = ({
  vertices,
  onAddAtCrosshair,
  onUndo,
  onClear,
  onClose,
}) => {
  const distance = lineLengthMeters(vertices);
  const perimeter = vertices.length >= 3 ? polygonPerimeterMeters(vertices) : 0;
  const area = vertices.length >= 3 ? polygonAreaSqMeters(vertices) : 0;

  return (
    <div
      role="region"
      aria-label="Measuring tool"
      className="absolute bottom-16 right-4 z-20 w-72 rounded-xl border border-neutral-200 bg-white/95 p-3 shadow-lg backdrop-blur-sm dark:border-neutral-700 dark:bg-[#232327]/95"
    >
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-neutral-900 dark:text-white">
          <Ruler className="h-3.5 w-3.5 text-[#5f9e18] dark:text-[#80cc28]" />
          <span>Measuring Tool</span>
        </div>
        <button
          type="button"
          aria-label="Close measuring tool"
          onClick={onClose}
          className="flex h-7 w-7 items-center justify-center rounded text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-700"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mb-3 space-y-1.5 rounded-lg bg-neutral-50 p-2.5 text-xs dark:bg-[#1a1a1d]">
        <div className="flex items-center justify-between">
          <span className="text-neutral-500 dark:text-neutral-400">Path Distance</span>
          <span className="font-mono font-semibold text-neutral-900 dark:text-white">
            {formatDistance(distance)}
          </span>
        </div>
        {vertices.length >= 3 && (
          <>
            <div className="flex items-center justify-between">
              <span className="text-neutral-500 dark:text-neutral-400">Perimeter</span>
              <span className="font-mono font-medium text-neutral-800 dark:text-neutral-200">
                {formatDistance(perimeter)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-neutral-500 dark:text-neutral-400">Area</span>
              <span className="font-mono font-semibold text-[#5f9e18] dark:text-[#80cc28]">
                {formatArea(area)}
              </span>
            </div>
          </>
        )}
        <div className="text-[11px] text-neutral-500 tabular-nums dark:text-neutral-400">
          {vertices.length === 0
            ? 'Click on the map or use Add Point to measure'
            : `${vertices.length} ${vertices.length === 1 ? 'vertex' : 'vertices'} placed`}
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onAddAtCrosshair}
          className="flex h-9 flex-1 items-center justify-center gap-1 rounded-lg bg-[#80cc28] px-2.5 text-xs font-semibold text-[#132104] whitespace-nowrap hover:bg-[#71b920]"
        >
          <Crosshair className="h-3.5 w-3.5" />
          <span>Add Point</span>
        </button>
        <button
          type="button"
          aria-label="Undo measure point"
          disabled={vertices.length === 0}
          onClick={onUndo}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-neutral-200 text-neutral-700 hover:bg-neutral-100 disabled:opacity-40 dark:border-neutral-700 dark:text-neutral-200 dark:hover:bg-neutral-700"
        >
          <Undo2 className="h-4 w-4" />
        </button>
        <button
          type="button"
          aria-label="Clear measurement"
          disabled={vertices.length === 0}
          onClick={onClear}
          className="flex h-9 items-center justify-center rounded-lg border border-neutral-200 px-2.5 text-xs font-medium text-neutral-700 hover:bg-neutral-100 disabled:opacity-40 dark:border-neutral-700 dark:text-neutral-200 dark:hover:bg-neutral-700"
        >
          Clear
        </button>
      </div>
    </div>
  );
};

interface GnssPanelProps {
  gnss: GnssPosition;
  coordFormat: CoordinateFormat;
  onToggleActive: () => void;
  onCenterOnGnss: () => void;
  onToggleTracking: () => void;
  onClose: () => void;
}

export const GnssPanel: React.FC<GnssPanelProps> = ({
  gnss,
  coordFormat,
  onToggleActive,
  onCenterOnGnss,
  onToggleTracking,
  onClose,
}) => {
  const trackDistance = lineLengthMeters(gnss.trackPoints);

  return (
    <div
      role="region"
      aria-label="GNSS positioning information"
      className="absolute left-4 top-4 z-20 w-72 rounded-xl border border-neutral-200 bg-white/95 p-3.5 shadow-lg backdrop-blur-sm dark:border-neutral-700 dark:bg-[#232327]/95"
    >
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs font-semibold text-neutral-900 dark:text-white">
          <Navigation className="h-4 w-4 text-[#2374b5] dark:text-[#64b5f6]" />
          <span>GNSS Positioning</span>
        </div>
        <button
          type="button"
          aria-label="Close GNSS panel"
          onClick={onClose}
          className="flex h-7 w-7 items-center justify-center rounded text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-700"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mb-3 flex items-center justify-between gap-3 rounded-lg border border-neutral-200 px-3 py-2 dark:border-neutral-700">
        <div className="min-w-0">
          <div className="truncate text-xs font-medium text-neutral-800 dark:text-neutral-100">
            Field Receiver
          </div>
          <div className="truncate text-[11px] text-neutral-500 dark:text-neutral-400">
            {gnss.active ? `${gnss.fixQuality} · ${gnss.satellitesUsed}/${gnss.satellitesInView} sats` : 'Receiver offline'}
          </div>
        </div>
        <button
          type="button"
          onClick={onToggleActive}
          className={`h-8 shrink-0 whitespace-nowrap rounded-lg px-3 text-xs font-semibold transition-colors ${
            gnss.active
              ? 'bg-[#2374b5] text-white hover:bg-[#1c5d91]'
              : 'bg-neutral-100 text-neutral-800 hover:bg-neutral-200 dark:bg-neutral-700 dark:text-white'
          }`}
        >
          {gnss.active ? 'Disconnect' : 'Enable GPS'}
        </button>
      </div>

      {gnss.active && (
        <>
          <dl className="mb-3 grid grid-cols-2 gap-x-3 gap-y-2 rounded-lg bg-neutral-50 p-2.5 text-xs dark:bg-[#1a1a1d]">
            <div className="col-span-2">
              <dt className="text-[11px] text-neutral-500 dark:text-neutral-400">Position</dt>
              <dd className="font-mono text-xs font-medium text-neutral-900 dark:text-white">
                {formatCoordinate(gnss.coordinate, coordFormat)}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-neutral-500 dark:text-neutral-400">H. Accuracy</dt>
              <dd className="font-mono font-semibold text-[#5f9e18] dark:text-[#80cc28]">
                ±{gnss.horizontalAccuracyMeters.toFixed(1)} m
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-neutral-500 dark:text-neutral-400">Altitude</dt>
              <dd className="font-mono font-medium text-neutral-900 dark:text-white">
                {gnss.altitudeMeters.toFixed(1)} m
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-neutral-500 dark:text-neutral-400">HDOP</dt>
              <dd className="font-mono font-medium text-neutral-900 dark:text-white">
                {gnss.hdop.toFixed(2)}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-neutral-500 dark:text-neutral-400">Speed</dt>
              <dd className="font-mono font-medium text-neutral-900 dark:text-white">
                {gnss.speedMps.toFixed(1)} m/s
              </dd>
            </div>
          </dl>

          {gnss.tracking && (
            <div className="mb-3 flex items-center justify-between rounded-lg border border-[#2374b5]/30 bg-[#2374b5]/10 px-2.5 py-2 text-xs text-[#1c5d91] dark:text-[#8ac7fa]">
              <span>Recording track ({gnss.trackPoints.length} pts)</span>
              <span className="font-mono font-semibold">{formatDistance(trackDistance)}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onCenterOnGnss}
              className="flex h-9 items-center justify-center gap-1.5 rounded-lg border border-neutral-200 text-xs font-medium text-neutral-700 hover:bg-neutral-50 dark:border-neutral-700 dark:text-neutral-200 dark:hover:bg-neutral-800"
            >
              <LocateFixed className="h-3.5 w-3.5" />
              <span>Center Map</span>
            </button>
            <button
              type="button"
              onClick={onToggleTracking}
              className={`flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors ${
                gnss.tracking
                  ? 'bg-red-600 text-white hover:bg-red-700'
                  : 'bg-[#80cc28] text-[#132104] hover:bg-[#71b920]'
              }`}
            >
              {gnss.tracking ? (
                <>
                  <Square className="h-3.5 w-3.5" />
                  <span>Save Track</span>
                </>
              ) : (
                <>
                  <Radio className="h-3.5 w-3.5" />
                  <span>Record Track</span>
                </>
              )}
            </button>
          </div>
        </>
      )}
    </div>
  );
};

interface BookmarksPanelProps {
  bookmarks: SpatialBookmark[];
  onAddBookmark: (name: string, group: string, color: string) => void;
  onJumpToBookmark: (bm: SpatialBookmark) => void;
  onDeleteBookmark: (id: string) => void;
  onClose: () => void;
}

const BOOKMARK_COLORS = [
  { hex: '#80cc28', label: 'Green' },
  { hex: '#ffa500', label: 'Orange' },
  { hex: '#c0392b', label: 'Red' },
  { hex: '#64b5f6', label: 'Blue' },
];

export const BookmarksPanel: React.FC<BookmarksPanelProps> = ({
  bookmarks,
  onAddBookmark,
  onJumpToBookmark,
  onDeleteBookmark,
  onClose,
}) => {
  const [name, setName] = useState('');
  const [color, setColor] = useState('#80cc28');
  const [error, setError] = useState('');

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Enter a bookmark name.');
      return;
    }
    onAddBookmark(trimmed, 'Field Bookmarks', color);
    setName('');
    setError('');
  };

  return (
    <div
      role="region"
      aria-label="Spatial bookmarks"
      className="absolute left-4 top-4 z-20 w-76 rounded-xl border border-neutral-200 bg-white/95 p-3.5 shadow-lg backdrop-blur-sm dark:border-neutral-700 dark:bg-[#232327]/95"
    >
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs font-semibold text-neutral-900 dark:text-white">
          <Bookmark className="h-4 w-4 text-[#5f9e18] dark:text-[#80cc28]" />
          <span>Spatial Bookmarks ({bookmarks.length})</span>
        </div>
        <button
          type="button"
          aria-label="Close bookmarks panel"
          onClick={onClose}
          className="flex h-7 w-7 items-center justify-center rounded text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-700"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <form onSubmit={handleCreate} noValidate className="mb-3 space-y-2">
        <div>
          <label htmlFor="bookmark-name-input" className="sr-only">
            Bookmark name
          </label>
          <input
            id="bookmark-name-input"
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (error) setError('');
            }}
            placeholder="Name current map view..."
            className="h-9 w-full rounded-lg border border-neutral-200 bg-white px-2.5 text-xs text-neutral-900 placeholder:text-neutral-400 focus:border-[#80cc28] focus:outline-none dark:border-neutral-700 dark:bg-[#1a1a1d] dark:text-white"
          />
          {error && (
            <p role="alert" className="mt-1 text-[11px] text-red-600 dark:text-red-400">
              {error}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5" role="radiogroup" aria-label="Bookmark color">
            {BOOKMARK_COLORS.map((swatch) => (
              <button
                key={swatch.hex}
                type="button"
                role="radio"
                aria-checked={color === swatch.hex}
                aria-label={`${swatch.label} bookmark color`}
                onClick={() => setColor(swatch.hex)}
                className={`h-5 w-5 rounded-full border-2 transition-transform ${
                  color === swatch.hex
                    ? 'scale-110 border-neutral-900 dark:border-white'
                    : 'border-transparent'
                }`}
                style={{ backgroundColor: swatch.hex }}
              />
            ))}
          </div>

          <button
            type="submit"
            className="flex h-8 items-center gap-1 rounded-lg bg-[#80cc28] px-3 text-xs font-semibold text-[#132104] hover:bg-[#71b920]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Save View</span>
          </button>
        </div>
      </form>

      <div className="max-h-56 space-y-1 overflow-y-auto border-t border-neutral-200 pt-2.5 dark:border-neutral-700">
        {bookmarks.length === 0 ? (
          <p className="py-2 text-center text-xs text-neutral-500 dark:text-neutral-400">
            No bookmarks saved for this project yet.
          </p>
        ) : (
          bookmarks.map((bm) => (
            <div
              key={bm.id}
              className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 hover:bg-neutral-100 dark:hover:bg-neutral-800"
            >
              <button
                type="button"
                onClick={() => onJumpToBookmark(bm)}
                className="flex min-w-0 flex-1 items-center gap-2 text-left"
              >
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: bm.color }}
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-medium text-neutral-900 dark:text-neutral-100">
                    {bm.name}
                  </div>
                  <div className="font-mono text-[10px] text-neutral-500 dark:text-neutral-400">
                    {bm.center[1].toFixed(4)}°, {bm.center[0].toFixed(4)}°
                  </div>
                </div>
              </button>
              <button
                type="button"
                aria-label={`Delete bookmark ${bm.name}`}
                onClick={() => onDeleteBookmark(bm.id)}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded text-neutral-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/30 dark:hover:text-red-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
