import React, { useEffect, useState } from 'react';
import type { Coordinate, CoordinateFormat, GisFeature, GisLayer } from '../types/gis';
import {
  formatArea,
  formatCoordinate,
  formatDistance,
  lineLengthMeters,
  polygonAreaSqMeters,
  polygonPerimeterMeters,
} from '../utils/gisMath';
import { Check, Lock, Trash2, X, ZoomIn } from 'lucide-react';

interface FeatureInspectorProps {
  layer: GisLayer;
  feature: GisFeature | null;
  draftCoordinates: Coordinate[] | null;
  isCreating: boolean;
  coordFormat: CoordinateFormat;
  onClose: () => void;
  onSave: (properties: Record<string, string | number | boolean>) => void;
  onDelete?: (layerId: string, featureId: string) => void;
  onZoomToFeature?: (feature: GisFeature) => void;
}

export const FeatureInspector: React.FC<FeatureInspectorProps> = ({
  layer,
  feature,
  draftCoordinates,
  isCreating,
  coordFormat,
  onClose,
  onSave,
  onDelete,
  onZoomToFeature,
}) => {
  const [values, setValues] = useState<Record<string, string | number | boolean>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    const initial: Record<string, string | number | boolean> = {};
    for (const field of layer.fields) {
      if (feature && feature.properties[field.key] !== undefined) {
        initial[field.key] = feature.properties[field.key];
      } else if (field.type === 'boolean') {
        initial[field.key] = false;
      } else if (field.type === 'select' && field.options && field.options.length > 0) {
        initial[field.key] = field.options[0];
      } else if (field.type === 'date') {
        initial[field.key] = new Date().toISOString().slice(0, 10);
      } else {
        initial[field.key] = '';
      }
    }
    setValues(initial);
    setErrors({});
    setConfirmDelete(false);
  }, [layer, feature, isCreating]);

  const coords = isCreating ? draftCoordinates ?? [] : feature?.coordinates ?? [];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (layer.readOnly) return;

    const nextErrors: Record<string, string> = {};
    const cleaned: Record<string, string | number | boolean> = {};

    for (const field of layer.fields) {
      const raw = values[field.key];
      if (field.type === 'number') {
        const str = String(raw ?? '').trim();
        if (field.required && str === '') {
          nextErrors[field.key] = `${field.label} is required.`;
          continue;
        }
        if (str !== '') {
          const num = Number(str);
          if (!Number.isFinite(num)) {
            nextErrors[field.key] = `Enter a valid number for ${field.label}.`;
            continue;
          }
          cleaned[field.key] = num;
        } else {
          cleaned[field.key] = 0;
        }
      } else if (field.type === 'boolean') {
        cleaned[field.key] = Boolean(raw);
      } else {
        const str = String(raw ?? '').trim();
        if (field.required && str === '') {
          nextErrors[field.key] = `${field.label} is required.`;
          continue;
        }
        cleaned[field.key] = str;
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    onSave(cleaned);
  };

  const title = isCreating
    ? `New ${layer.name} Feature`
    : String(feature?.properties.name ?? 'Feature Attributes');

  return (
    <aside
      aria-label="Feature attribute form"
      className="fixed inset-y-14 right-0 z-30 flex w-full max-w-sm flex-col border-l border-neutral-200 bg-white shadow-xl lg:static lg:inset-auto lg:h-full lg:w-80 lg:shadow-none dark:border-neutral-800 dark:bg-[#1c1b1f]"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 border-b border-neutral-200 px-4 py-3 dark:border-neutral-800">
        <div className="min-w-0">
          <h2 className="truncate font-display text-sm font-semibold text-neutral-900 dark:text-white">
            {title}
          </h2>
          <div className="mt-0.5 flex items-center gap-1.5 text-xs text-neutral-500 dark:text-neutral-400">
            <span>{layer.name}</span>
            <span aria-hidden="true">·</span>
            <span>{layer.geometryType}</span>
            {layer.readOnly && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-0.5 text-amber-600 dark:text-amber-400">
                  <Lock className="h-3 w-3" /> Read-only
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {!isCreating && feature && onZoomToFeature && (
            <button
              type="button"
              aria-label="Zoom to feature"
              title="Zoom to feature"
              onClick={() => onZoomToFeature(feature)}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-white"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            aria-label="Close attribute form"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Geometry Metrics Summary */}
      <div className="border-b border-neutral-200 bg-neutral-50 px-4 py-2.5 text-xs dark:border-neutral-800 dark:bg-[#242428]">
        {layer.geometryType === 'Point' && coords[0] && (
          <div className="flex items-center justify-between gap-2">
            <span className="text-neutral-500 dark:text-neutral-400">Coordinates</span>
            <span className="font-mono text-[11px] font-medium text-neutral-800 dark:text-neutral-200">
              {formatCoordinate(coords[0], coordFormat)}
            </span>
          </div>
        )}
        {layer.geometryType === 'LineString' && (
          <div className="flex items-center justify-between gap-2">
            <span className="text-neutral-500 dark:text-neutral-400">
              Length ({coords.length} vertices)
            </span>
            <span className="font-mono text-[11px] font-medium text-neutral-800 dark:text-neutral-200">
              {formatDistance(lineLengthMeters(coords))}
            </span>
          </div>
        )}
        {layer.geometryType === 'Polygon' && (
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-neutral-500 dark:text-neutral-400">Area</span>
              <span className="font-mono text-[11px] font-medium text-neutral-800 dark:text-neutral-200">
                {formatArea(polygonAreaSqMeters(coords))}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-neutral-500 dark:text-neutral-400">Perimeter</span>
              <span className="font-mono text-[11px] font-medium text-neutral-800 dark:text-neutral-200">
                {formatDistance(polygonPerimeterMeters(coords))}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Attribute Form */}
      <form onSubmit={handleSubmit} noValidate className="flex flex-1 flex-col overflow-hidden">
        <div className="flex-1 space-y-3.5 overflow-y-auto px-4 py-4">
          {layer.fields.map((field) => {
            const inputId = `qfield-attr-${field.key}`;
            const val = values[field.key];
            const err = errors[field.key];

            return (
              <div key={field.key}>
                {field.type === 'boolean' ? (
                  <label
                    htmlFor={inputId}
                    className="flex items-center justify-between gap-3 rounded-lg border border-neutral-200 px-3 py-2.5 text-sm text-neutral-800 dark:border-neutral-700 dark:text-neutral-200"
                  >
                    <span>{field.label}</span>
                    <input
                      id={inputId}
                      type="checkbox"
                      disabled={layer.readOnly}
                      checked={Boolean(val)}
                      onChange={(e) =>
                        setValues((prev) => ({ ...prev, [field.key]: e.target.checked }))
                      }
                      className="h-4 w-4 accent-[#80cc28]"
                    />
                  </label>
                ) : (
                  <>
                    <label
                      htmlFor={inputId}
                      className="mb-1 flex items-center justify-between text-xs font-medium text-neutral-700 dark:text-neutral-300"
                    >
                      <span>
                        {field.label}
                        {field.required && <span className="ml-0.5 text-red-600">*</span>}
                      </span>
                      {field.unit && (
                        <span className="font-mono text-[11px] text-neutral-400">
                          {field.unit}
                        </span>
                      )}
                    </label>

                    {field.type === 'select' ? (
                      <select
                        id={inputId}
                        disabled={layer.readOnly}
                        value={String(val ?? '')}
                        onChange={(e) =>
                          setValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                        }
                        className="h-9 w-full rounded-lg border border-neutral-200 bg-white px-2.5 text-sm text-neutral-900 focus:border-[#80cc28] focus:outline-none disabled:opacity-60 dark:border-neutral-700 dark:bg-[#26262a] dark:text-neutral-100"
                      >
                        {(field.options ?? []).map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    ) : field.type === 'textarea' ? (
                      <textarea
                        id={inputId}
                        rows={3}
                        disabled={layer.readOnly}
                        placeholder={field.placeholder}
                        value={String(val ?? '')}
                        onChange={(e) =>
                          setValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                        }
                        className="w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-[#80cc28] focus:outline-none disabled:opacity-60 dark:border-neutral-700 dark:bg-[#26262a] dark:text-neutral-100"
                      />
                    ) : (
                      <input
                        id={inputId}
                        type={field.type === 'number' ? 'number' : field.type === 'date' ? 'date' : 'text'}
                        step={field.type === 'number' ? 'any' : undefined}
                        disabled={layer.readOnly}
                        placeholder={field.placeholder}
                        value={String(val ?? '')}
                        onChange={(e) =>
                          setValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                        }
                        aria-invalid={Boolean(err)}
                        className={`h-9 w-full rounded-lg border bg-white px-3 text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none disabled:opacity-60 dark:bg-[#26262a] dark:text-neutral-100 ${
                          err
                            ? 'border-red-500 focus:border-red-500'
                            : 'border-neutral-200 focus:border-[#80cc28] dark:border-neutral-700'
                        }`}
                      />
                    )}

                    {err && (
                      <p role="alert" className="mt-1 text-xs text-red-600 dark:text-red-400">
                        {err}
                      </p>
                    )}
                  </>
                )}
              </div>
            );
          })}
        </div>

        {/* Footer Actions */}
        <div className="border-t border-neutral-200 p-3 dark:border-neutral-800">
          {!layer.readOnly ? (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex h-9 flex-1 items-center justify-center rounded-lg border border-neutral-200 text-xs font-medium text-neutral-700 hover:bg-neutral-50 dark:border-neutral-700 dark:text-neutral-200 dark:hover:bg-neutral-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#80cc28] text-xs font-semibold text-[#132104] hover:bg-[#71b920] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#80cc28]"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>{isCreating ? 'Save Feature' : 'Save Changes'}</span>
                </button>
              </div>

              {!isCreating && feature && onDelete && (
                <div>
                  {!confirmDelete ? (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      className="flex h-8 w-full items-center justify-center gap-1.5 rounded-lg text-xs font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Delete Feature</span>
                    </button>
                  ) : (
                    <div className="flex items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 dark:border-red-900/60 dark:bg-red-950/40">
                      <span className="text-xs text-red-700 dark:text-red-300">
                        Remove permanently?
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(false)}
                          className="rounded px-2 py-1 text-xs font-medium text-neutral-600 hover:bg-white dark:text-neutral-300"
                        >
                          Keep
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(layer.id, feature.id)}
                          className="rounded bg-red-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-red-700"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <p className="text-center text-xs text-neutral-500 dark:text-neutral-400">
              This layer is marked read-only in the project configuration.
            </p>
          )}
        </div>
      </form>
    </aside>
  );
};
