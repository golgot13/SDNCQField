import React, { useEffect, useRef, useState } from 'react';
import type {
  Coordinate,
  CoordinateFormat,
  GisFeature,
  GisLayer,
  GnssPosition,
  MapThemeId,
  MapViewport,
  WorkspaceMode,
} from '../types/gis';
import {
  computeScaleBar,
  formatCoordinate,
  formatDistance,
  haversineDistanceMeters,
  hitTestFeature,
  lonLatToScreen,
  lonLatToWorldPx,
  screenToLonLat,
  worldPxToLonLat,
} from '../utils/gisMath';
import { Compass, Crosshair, Maximize2, Minus, Plus } from 'lucide-react';

interface MapCanvasProps {
  layers: GisLayer[];
  viewport: MapViewport;
  onViewportChange: (next: MapViewport) => void;
  mode: WorkspaceMode;
  activeLayerId: string | null;
  selectedFeatureId: string | null;
  draftVertices: Coordinate[];
  measureVertices: Coordinate[];
  gnss: GnssPosition;
  mapTheme: MapThemeId;
  darkMode: boolean;
  showGrid: boolean;
  coordFormat: CoordinateFormat;
  onSelectFeature: (layerId: string, featureId: string) => void;
  onClearSelection: () => void;
  onAddDraftVertex: (coord: Coordinate) => void;
  onAddMeasureVertex: (coord: Coordinate) => void;
  onZoomToProject: () => void;
  onToggleCoordFormat: () => void;
}

interface BasemapPalette {
  bg: string;
  contourMajor: string;
  contourMinor: string;
  water: string;
  roadCasing: string;
  roadFill: string;
  gridLine: string;
  gridLabel: string;
  featureLabelBg: string;
  featureLabelText: string;
}

function getBasemapPalette(theme: MapThemeId, darkMode: boolean): BasemapPalette {
  if (theme === 'high-contrast') {
    return darkMode
      ? {
          bg: '#121316',
          contourMajor: 'rgba(255,255,255,0.16)',
          contourMinor: 'rgba(255,255,255,0.06)',
          water: 'rgba(56, 152, 236, 0.35)',
          roadCasing: 'rgba(255,255,255,0.12)',
          roadFill: 'rgba(255,255,255,0.22)',
          gridLine: 'rgba(255,255,255,0.1)',
          gridLabel: 'rgba(230,225,229,0.72)',
          featureLabelBg: 'rgba(18,19,22,0.88)',
          featureLabelText: '#ffffff',
        }
      : {
          bg: '#ffffff',
          contourMajor: 'rgba(28,27,31,0.18)',
          contourMinor: 'rgba(28,27,31,0.07)',
          water: 'rgba(35, 116, 181, 0.25)',
          roadCasing: 'rgba(28,27,31,0.14)',
          roadFill: 'rgba(28,27,31,0.08)',
          gridLine: 'rgba(28,27,31,0.11)',
          gridLabel: 'rgba(28,27,31,0.72)',
          featureLabelBg: 'rgba(255,255,255,0.94)',
          featureLabelText: '#111111',
        };
  }

  if (theme === 'topo-relief') {
    return darkMode
      ? {
          bg: '#1a201d',
          contourMajor: 'rgba(176, 198, 178, 0.16)',
          contourMinor: 'rgba(176, 198, 178, 0.06)',
          water: 'rgba(72, 146, 206, 0.32)',
          roadCasing: 'rgba(0,0,0,0.4)',
          roadFill: 'rgba(130, 142, 134, 0.28)',
          gridLine: 'rgba(196, 214, 198, 0.08)',
          gridLabel: 'rgba(196, 214, 198, 0.65)',
          featureLabelBg: 'rgba(26, 32, 29, 0.86)',
          featureLabelText: '#ecf2ed',
        }
      : {
          bg: '#efeede',
          contourMajor: 'rgba(138, 120, 88, 0.24)',
          contourMinor: 'rgba(138, 120, 88, 0.1)',
          water: 'rgba(84, 158, 214, 0.32)',
          roadCasing: 'rgba(148, 136, 114, 0.35)',
          roadFill: 'rgba(255, 253, 245, 0.85)',
          gridLine: 'rgba(92, 84, 68, 0.11)',
          gridLabel: 'rgba(74, 66, 52, 0.72)',
          featureLabelBg: 'rgba(255, 253, 245, 0.9)',
          featureLabelText: '#26231d',
        };
  }

  // Default: field-survey (crisp neutral cartographic canvas)
  return darkMode
    ? {
        bg: '#181a1f',
        contourMajor: 'rgba(154, 166, 184, 0.14)',
        contourMinor: 'rgba(154, 166, 184, 0.05)',
        water: 'rgba(64, 138, 204, 0.28)',
        roadCasing: 'rgba(12, 14, 18, 0.45)',
        roadFill: 'rgba(120, 132, 148, 0.22)',
        gridLine: 'rgba(180, 192, 208, 0.08)',
        gridLabel: 'rgba(190, 200, 214, 0.62)',
        featureLabelBg: 'rgba(24, 26, 31, 0.86)',
        featureLabelText: '#f1f3f5',
      }
    : {
        bg: '#f2f4f0',
        contourMajor: 'rgba(104, 118, 102, 0.18)',
        contourMinor: 'rgba(104, 118, 102, 0.075)',
        water: 'rgba(76, 152, 212, 0.26)',
        roadCasing: 'rgba(140, 148, 138, 0.32)',
        roadFill: 'rgba(255, 255, 255, 0.88)',
        gridLine: 'rgba(74, 86, 78, 0.09)',
        gridLabel: 'rgba(68, 78, 72, 0.68)',
        featureLabelBg: 'rgba(255, 255, 255, 0.92)',
        featureLabelText: '#1c1b1f',
      };
}

function drawProceduralCartography(
  ctx: CanvasRenderingContext2D,
  viewport: MapViewport,
  palette: BasemapPalette,
  showGrid: boolean
) {
  const { width, height, zoom } = viewport;
  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, width, height);

  const topLeft = screenToLonLat([0, 0], viewport);
  const bottomRight = screenToLonLat([width, height], viewport);
  const minLon = Math.min(topLeft[0], bottomRight[0]);
  const maxLon = Math.max(topLeft[0], bottomRight[0]);
  const minLat = Math.min(topLeft[1], bottomRight[1]);
  const maxLat = Math.max(topLeft[1], bottomRight[1]);

  // 1. Procedural topographic elevation contours anchored to geographic coordinates
  const contourStep = zoom >= 15 ? 0.0018 : zoom >= 13 ? 0.006 : 0.025;
  const startLat = Math.floor(minLat / contourStep) * contourStep - contourStep;
  const endLat = maxLat + contourStep;

  ctx.save();
  let idx = 0;
  for (let lat = startLat; lat <= endLat; lat += contourStep) {
    idx++;
    const isMajor = idx % 4 === 0;
    ctx.beginPath();
    ctx.strokeStyle = isMajor ? palette.contourMajor : palette.contourMinor;
    ctx.lineWidth = isMajor ? 1.25 : 0.75;

    const samples = 44;
    for (let s = 0; s <= samples; s++) {
      const lon = minLon + ((maxLon - minLon) * s) / samples;
      const wave =
        Math.sin(lon * 240 + lat * 120) * contourStep * 0.42 +
        Math.cos(lon * 110 - lat * 180) * contourStep * 0.28;
      const [sx, sy] = lonLatToScreen([lon, lat + wave], viewport);
      if (s === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();
  }

  // 2. Subtle regional waterway curve anchored in geo space
  const riverPeriod = zoom >= 14 ? 0.015 : 0.06;
  const riverBaseLat = Math.round(viewport.center[1] / riverPeriod) * riverPeriod - riverPeriod * 0.12;
  ctx.beginPath();
  ctx.strokeStyle = palette.water;
  ctx.lineWidth = Math.max(3, Math.min(12, (zoom - 10) * 1.6));
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let s = 0; s <= 40; s++) {
    const lon = minLon - 0.005 + ((maxLon - minLon + 0.01) * s) / 40;
    const lat =
      riverBaseLat +
      Math.sin(lon * 165) * 0.0014 +
      Math.cos(lon * 72) * 0.0008;
    const [sx, sy] = lonLatToScreen([lon, lat], viewport);
    if (s === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
  }
  ctx.stroke();

  // 3. Subtle secondary cartographic reference roads
  const roadStep = zoom >= 15 ? 0.005 : zoom >= 13 ? 0.015 : 0.05;
  const rStartLon = Math.floor(minLon / roadStep) * roadStep;
  for (let lon = rStartLon; lon <= maxLon + roadStep; lon += roadStep) {
    ctx.beginPath();
    for (let s = 0; s <= 24; s++) {
      const lat = minLat + ((maxLat - minLat) * s) / 24;
      const bend = Math.sin(lat * 320 + lon * 90) * roadStep * 0.14;
      const [sx, sy] = lonLatToScreen([lon + bend, lat], viewport);
      if (s === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.strokeStyle = palette.roadCasing;
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.strokeStyle = palette.roadFill;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();

  // 4. Optional WGS84 coordinate graticule grid
  if (showGrid) {
    const spanLon = maxLon - minLon;
    const rawStep = spanLon / 5;
    const gridSteps = [0.0005, 0.001, 0.002, 0.005, 0.01, 0.02, 0.05, 0.1, 0.25, 0.5, 1, 2, 5];
    let gridStep = gridSteps[gridSteps.length - 1];
    for (const st of gridSteps) {
      if (st >= rawStep) {
        gridStep = st;
        break;
      }
    }

    ctx.save();
    ctx.strokeStyle = palette.gridLine;
    ctx.lineWidth = 1;
    ctx.font = '500 10px "JetBrains Mono", monospace';
    ctx.fillStyle = palette.gridLabel;

    const firstLon = Math.ceil(minLon / gridStep) * gridStep;
    for (let lon = firstLon; lon <= maxLon; lon += gridStep) {
      const [sx] = lonLatToScreen([lon, viewport.center[1]], viewport);
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, height);
      ctx.stroke();
      ctx.fillText(`${lon.toFixed(gridStep < 0.01 ? 4 : 3)}°`, sx + 4, 14);
    }

    const firstLat = Math.ceil(minLat / gridStep) * gridStep;
    for (let lat = firstLat; lat <= maxLat; lat += gridStep) {
      const [, sy] = lonLatToScreen([viewport.center[0], lat], viewport);
      ctx.beginPath();
      ctx.moveTo(0, sy);
      ctx.lineTo(width, sy);
      ctx.stroke();
      ctx.fillText(`${lat.toFixed(gridStep < 0.01 ? 4 : 3)}°`, 6, sy - 4);
    }
    ctx.restore();
  }
}

function drawFeatureLabel(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  palette: BasemapPalette,
  selected: boolean
) {
  if (!text) return;
  ctx.save();
  ctx.font = `${selected ? '600' : '500'} 11px "DM Sans", sans-serif`;
  const metrics = ctx.measureText(text);
  const padX = 6;
  const boxW = metrics.width + padX * 2;
  const boxH = 19;
  const bx = x - boxW / 2;
  const by = y;

  ctx.fillStyle = selected ? '#80cc28' : palette.featureLabelBg;
  ctx.beginPath();
  ctx.roundRect(bx, by, boxW, boxH, 4);
  ctx.fill();

  if (!selected) {
    ctx.strokeStyle = 'rgba(0,0,0,0.12)';
    ctx.lineWidth = 0.75;
    ctx.stroke();
  }

  ctx.fillStyle = selected ? '#131d05' : palette.featureLabelText;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, by + boxH / 2 + 0.5);
  ctx.restore();
}

export const MapCanvas: React.FC<MapCanvasProps> = ({
  layers,
  viewport,
  onViewportChange,
  mode,
  activeLayerId,
  selectedFeatureId,
  draftVertices,
  measureVertices,
  gnss,
  mapTheme,
  darkMode,
  showGrid,
  coordFormat,
  onSelectFeature,
  onClearSelection,
  onAddDraftVertex,
  onAddMeasureVertex,
  onZoomToProject,
  onToggleCoordFormat,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [cursorCoord, setCursorCoord] = useState<Coordinate | null>(null);
  const [hoverFeatureId, setHoverFeatureId] = useState<string | null>(null);

  const dragState = useRef<{
    dragging: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    startCenterWorld: [number, number];
  }>({
    dragging: false,
    moved: false,
    startX: 0,
    startY: 0,
    startCenterWorld: [0, 0],
  });

  // Keep viewport dimensions synced to container size
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      const w = Math.max(200, Math.round(rect.width));
      const h = Math.max(200, Math.round(rect.height));
      if (w !== viewport.width || h !== viewport.height) {
        onViewportChange({ ...viewport, width: w, height: h });
      }
    };
    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, [viewport, onViewportChange]);

  // Render map layers & overlays whenever state changes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(viewport.width * dpr);
    canvas.height = Math.round(viewport.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const palette = getBasemapPalette(mapTheme, darkMode);
    drawProceduralCartography(ctx, viewport, palette, showGrid);

    const visibleLayers = layers.filter((l) => l.visible);

    interface QueuedLabel {
      text: string;
      x: number;
      y: number;
      selected: boolean;
      priority: number;
    }
    const labelQueue: QueuedLabel[] = [];

    // Draw order: Polygons -> LineStrings -> Points
    const drawLayerGroup = (type: GisLayer['geometryType']) => {
      for (const layer of visibleLayers) {
        if (layer.geometryType !== type) continue;
        for (const feature of layer.features) {
          const isSelected = feature.id === selectedFeatureId;
          const isHovered = feature.id === hoverFeatureId;
          const label = String(feature.properties.name ?? '');

          if (type === 'Polygon' && feature.coordinates.length >= 3) {
            const pts = feature.coordinates.map((c) => lonLatToScreen(c, viewport));
            ctx.save();
            ctx.beginPath();
            pts.forEach(([x, y], i) => {
              if (i === 0) ctx.moveTo(x, y);
              else ctx.lineTo(x, y);
            });
            ctx.closePath();
            ctx.globalAlpha = isSelected ? Math.min(0.65, layer.opacity + 0.2) : layer.opacity;
            ctx.fillStyle = layer.color;
            ctx.fill();

            ctx.globalAlpha = 1;
            ctx.lineWidth = isSelected ? 3 : isHovered ? 2.25 : 1.75;
            ctx.strokeStyle = isSelected ? '#80cc28' : layer.strokeColor;
            ctx.stroke();
            ctx.restore();

            const avgX = pts.reduce((acc, p) => acc + p[0], 0) / pts.length;
            const avgY = pts.reduce((acc, p) => acc + p[1], 0) / pts.length;
            if (isSelected || viewport.zoom >= 14) {
              labelQueue.push({
                text: label,
                x: avgX,
                y: avgY - 9,
                selected: isSelected,
                priority: isSelected ? 100 : 10,
              });
            }
          }

          if (type === 'LineString' && feature.coordinates.length >= 2) {
            const pts = feature.coordinates.map((c) => lonLatToScreen(c, viewport));
            ctx.save();
            ctx.beginPath();
            pts.forEach(([x, y], i) => {
              if (i === 0) ctx.moveTo(x, y);
              else ctx.lineTo(x, y);
            });
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.globalAlpha = layer.opacity;

            ctx.strokeStyle = isSelected ? '#80cc28' : darkMode ? 'rgba(0,0,0,0.65)' : 'rgba(255,255,255,0.85)';
            ctx.lineWidth = isSelected ? 8 : isHovered ? 6.5 : 5;
            ctx.stroke();

            ctx.strokeStyle = layer.color;
            ctx.lineWidth = isSelected ? 4 : 3;
            ctx.stroke();
            ctx.restore();

            if (isSelected || viewport.zoom >= 15) {
              const mid = pts[Math.floor(pts.length / 2)];
              labelQueue.push({
                text: label,
                x: mid[0],
                y: mid[1] - 24,
                selected: isSelected,
                priority: isSelected ? 100 : 20,
              });
            }
          }

          if (type === 'Point' && feature.coordinates.length >= 1) {
            const [x, y] = lonLatToScreen(feature.coordinates[0], viewport);
            ctx.save();
            if (isSelected) {
              ctx.beginPath();
              ctx.arc(x, y, 16, 0, Math.PI * 2);
              ctx.fillStyle = 'rgba(128, 204, 40, 0.28)';
              ctx.fill();
              ctx.lineWidth = 2;
              ctx.strokeStyle = '#80cc28';
              ctx.stroke();
            }

            ctx.beginPath();
            ctx.arc(x, y, isHovered || isSelected ? 9 : 7.5, 0, Math.PI * 2);
            ctx.fillStyle = '#ffffff';
            ctx.fill();

            ctx.beginPath();
            ctx.arc(x, y, isHovered || isSelected ? 6.5 : 5.5, 0, Math.PI * 2);
            ctx.fillStyle = layer.color;
            ctx.fill();
            ctx.lineWidth = 1.5;
            ctx.strokeStyle = layer.strokeColor;
            ctx.stroke();
            ctx.restore();

            labelQueue.push({
              text: label,
              x,
              y: y + 12,
              selected: isSelected,
              priority: isSelected ? 100 : isHovered ? 90 : 50,
            });
          }
        }
      }
    };

    drawLayerGroup('Polygon');
    drawLayerGroup('LineString');
    drawLayerGroup('Point');

    // Render feature labels with greedy 2D collision avoidance (highest priority first)
    labelQueue.sort((a, b) => b.priority - a.priority);
    const placedBoxes: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
    for (const item of labelQueue) {
      if (!item.text) continue;
      ctx.font = `${item.selected ? '600' : '500'} 11px "DM Sans", sans-serif`;
      const w = ctx.measureText(item.text).width + 14;
      const h = 21;
      const pad = 4;
      const box = {
        x1: item.x - w / 2 - pad,
        y1: item.y - pad,
        x2: item.x + w / 2 + pad,
        y2: item.y + h + pad,
      };
      const overlaps = placedBoxes.some(
        (b) => !(box.x2 < b.x1 || box.x1 > b.x2 || box.y2 < b.y1 || box.y1 > b.y2)
      );
      if (!overlaps || item.selected) {
        drawFeatureLabel(ctx, item.text, item.x, item.y, palette, item.selected);
        placedBoxes.push(box);
      }
    }

    // Draw GNSS track recording polyline if active
    if (gnss.trackPoints.length >= 2) {
      const pts = gnss.trackPoints.map((c) => lonLatToScreen(c, viewport));
      ctx.save();
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.strokeStyle = '#2374b5';
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 4]);
      ctx.stroke();
      ctx.restore();
    }

    // Draw GNSS blue position dot & accuracy ring
    if (gnss.active) {
      const [gx, gy] = lonLatToScreen(gnss.coordinate, viewport);
      const radiusPx = Math.max(
        14,
        Math.min(
          90,
          gnss.horizontalAccuracyMeters /
            ((Math.cos((gnss.coordinate[1] * Math.PI) / 180) * 2 * Math.PI * 6378137) /
              (256 * Math.pow(2, viewport.zoom)))
        )
      );

      ctx.save();
      ctx.beginPath();
      ctx.arc(gx, gy, radiusPx, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(100, 181, 246, 0.22)';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = 'rgba(35, 116, 181, 0.7)';
      ctx.stroke();

      // Heading wedge
      const rad = ((gnss.headingDeg - 90) * Math.PI) / 180;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.arc(gx, gy, 24, rad - 0.35, rad + 0.35);
      ctx.closePath();
      ctx.fillStyle = 'rgba(35, 116, 181, 0.35)';
      ctx.fill();

      // Blue GNSS dot
      ctx.beginPath();
      ctx.arc(gx, gy, 8, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(gx, gy, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = '#2374b5';
      ctx.fill();
      ctx.restore();
    }

    // Draw Digitizing rubberband preview
    if (mode === 'digitize' && draftVertices.length > 0) {
      const activeLayer = layers.find((l) => l.id === activeLayerId);
      const pts = draftVertices.map((c) => lonLatToScreen(c, viewport));
      ctx.save();
      if (pts.length >= 2) {
        ctx.beginPath();
        pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
        if (activeLayer?.geometryType === 'Polygon' && pts.length >= 3) {
          ctx.closePath();
          ctx.fillStyle = 'rgba(128, 204, 40, 0.22)';
          ctx.fill();
        }
        ctx.strokeStyle = '#80cc28';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
      pts.forEach(([x, y], idx) => {
        ctx.beginPath();
        ctx.arc(x, y, idx === pts.length - 1 ? 6 : 4.5, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = idx === pts.length - 1 ? '#4CAF50' : '#c0392b';
        ctx.stroke();
      });
      ctx.restore();
    }

    // Draw Measuring Tool rubberband & segment distance labels
    if (mode === 'measure' && measureVertices.length > 0) {
      const pts = measureVertices.map((c) => lonLatToScreen(c, viewport));
      ctx.save();
      if (pts.length >= 2) {
        ctx.beginPath();
        pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
        if (pts.length >= 3) {
          ctx.closePath();
          ctx.fillStyle = 'rgba(152, 78, 163, 0.16)';
          ctx.fill();
        }
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 5;
        ctx.stroke();
        ctx.strokeStyle = '#1c1b1f';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([6, 4]);
        ctx.stroke();
        ctx.setLineDash([]);

        // Segment distance labels
        for (let i = 1; i < measureVertices.length; i++) {
          const segDist = haversineDistanceMeters(measureVertices[i - 1], measureVertices[i]);
          const mx = (pts[i - 1][0] + pts[i][0]) / 2;
          const my = (pts[i - 1][1] + pts[i][1]) / 2;
          drawFeatureLabel(ctx, formatDistance(segDist), mx, my - 10, palette, false);
        }
      }
      pts.forEach(([x, y]) => {
        ctx.beginPath();
        ctx.arc(x, y, 6, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#1c1b1f';
        ctx.stroke();
      });
      ctx.restore();
    }
  }, [
    layers,
    viewport,
    mode,
    activeLayerId,
    selectedFeatureId,
    hoverFeatureId,
    draftVertices,
    measureVertices,
    gnss,
    mapTheme,
    darkMode,
    showGrid,
  ]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragState.current = {
      dragging: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      startCenterWorld: lonLatToWorldPx(viewport.center, viewport.zoom),
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    setCursorCoord(screenToLonLat([sx, sy], viewport));

    if (dragState.current.dragging) {
      const dx = e.clientX - dragState.current.startX;
      const dy = e.clientY - dragState.current.startY;
      if (Math.hypot(dx, dy) > 4) {
        dragState.current.moved = true;
      }
      if (dragState.current.moved) {
        const nextWorld: [number, number] = [
          dragState.current.startCenterWorld[0] - dx,
          dragState.current.startCenterWorld[1] - dy,
        ];
        onViewportChange({
          ...viewport,
          center: worldPxToLonLat(nextWorld, viewport.zoom),
        });
      }
      return;
    }

    if (mode === 'browse') {
      const hit = hitTestFeature(sx, sy, layers, viewport);
      setHoverFeatureId(hit ? hit.feature.id : null);
    } else if (hoverFeatureId !== null) {
      setHoverFeatureId(null);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragState.current.dragging) return;
    const wasMoved = dragState.current.moved;
    dragState.current.dragging = false;

    if (!wasMoved) {
      const rect = e.currentTarget.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const geo = screenToLonLat([sx, sy], viewport);

      if (mode === 'browse') {
        const hit = hitTestFeature(sx, sy, layers, viewport);
        if (hit) {
          onSelectFeature(hit.layer.id, hit.feature.id);
        } else {
          onClearSelection();
        }
      } else if (mode === 'digitize') {
        onAddDraftVertex(geo);
      } else if (mode === 'measure') {
        onAddMeasureVertex(geo);
      }
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const beforeGeo = screenToLonLat([sx, sy], viewport);
    const delta = e.deltaY < 0 ? 0.65 : -0.65;
    const nextZoom = Math.max(3, Math.min(19, viewport.zoom + delta));
    const tempViewport: MapViewport = { ...viewport, zoom: nextZoom };
    const [afterX, afterY] = lonLatToScreen(beforeGeo, tempViewport);
    const [cx, cy] = lonLatToWorldPx(viewport.center, nextZoom);
    const adjustedCenter = worldPxToLonLat([cx + (afterX - sx), cy + (afterY - sy)], nextZoom);
    onViewportChange({ ...viewport, zoom: nextZoom, center: adjustedCenter });
  };

  const totalVisibleFeatures = layers
    .filter((l) => l.visible)
    .reduce((sum, l) => sum + l.features.length, 0);

  const scaleBar = computeScaleBar(viewport.center[1], viewport.zoom, 120);
  const displayCoord = cursorCoord ?? viewport.center;

  return (
    <div
      ref={containerRef}
      className="relative flex-1 h-full w-full overflow-hidden select-none bg-[#f2f4f0] dark:bg-[#181a1f]"
    >
      <canvas
        ref={canvasRef}
        data-testid="gis-map-canvas"
        data-mode={mode}
        data-zoom={viewport.zoom.toFixed(2)}
        data-visible-features={totalVisibleFeatures}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={() => {
          dragState.current.dragging = false;
          setCursorCoord(null);
          setHoverFeatureId(null);
        }}
        onWheel={handleWheel}
        className={`block h-full w-full touch-none ${
          mode === 'browse'
            ? hoverFeatureId
              ? 'cursor-pointer'
              : 'cursor-grab active:cursor-grabbing'
            : 'cursor-crosshair'
        }`}
      />

      {/* QField Center Crosshair Coordinate Locator (shown in Digitize & Measure modes) */}
      {(mode === 'digitize' || mode === 'measure') && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center"
        >
          <div className="relative flex items-center justify-center">
            <div className="h-9 w-9 rounded-full border-2 border-[#80cc28] bg-[#80cc28]/10 shadow-sm" />
            <div className="absolute h-5 w-0.5 bg-[#1c1b1f] dark:bg-white" />
            <div className="absolute h-0.5 w-5 bg-[#1c1b1f] dark:bg-white" />
            <div className="absolute h-1.5 w-1.5 rounded-full bg-[#80cc28]" />
          </div>
        </div>
      )}

      {/* Right-edge Map Zoom & Extent Controls */}
      <div className="absolute right-4 top-4 z-10 flex flex-col gap-1.5">
        <div className="flex flex-col overflow-hidden rounded-lg border border-neutral-200 bg-white/95 shadow-sm backdrop-blur-sm dark:border-neutral-700 dark:bg-[#232327]/95">
          <button
            type="button"
            aria-label="Zoom in"
            onClick={() =>
              onViewportChange({
                ...viewport,
                zoom: Math.min(19, viewport.zoom + 1),
              })
            }
            className="flex h-10 w-10 items-center justify-center text-neutral-700 transition-colors hover:bg-neutral-100 focus-visible:outline-2 focus-visible:outline-[#80cc28] dark:text-neutral-200 dark:hover:bg-neutral-700"
          >
            <Plus className="h-4 w-4" />
          </button>
          <div className="h-px bg-neutral-200 dark:bg-neutral-700" />
          <button
            type="button"
            aria-label="Zoom out"
            onClick={() =>
              onViewportChange({
                ...viewport,
                zoom: Math.max(3, viewport.zoom - 1),
              })
            }
            className="flex h-10 w-10 items-center justify-center text-neutral-700 transition-colors hover:bg-neutral-100 focus-visible:outline-2 focus-visible:outline-[#80cc28] dark:text-neutral-200 dark:hover:bg-neutral-700"
          >
            <Minus className="h-4 w-4" />
          </button>
        </div>

        <button
          type="button"
          aria-label="Zoom to project extent"
          title="Zoom to project extent"
          onClick={onZoomToProject}
          className="flex h-10 w-10 items-center justify-center rounded-lg border border-neutral-200 bg-white/95 text-neutral-700 shadow-sm backdrop-blur-sm transition-colors hover:bg-neutral-100 focus-visible:outline-2 focus-visible:outline-[#80cc28] dark:border-neutral-700 dark:bg-[#232327]/95 dark:text-neutral-200 dark:hover:bg-neutral-700"
        >
          <Maximize2 className="h-4 w-4" />
        </button>

        <div
          aria-label="North indicator"
          className="flex h-10 w-10 items-center justify-center rounded-lg border border-neutral-200 bg-white/95 text-neutral-600 shadow-sm backdrop-blur-sm dark:border-neutral-700 dark:bg-[#232327]/95 dark:text-neutral-300"
          title="True North"
        >
          <Compass className="h-4 w-4" />
        </div>
      </div>

      {/* Bottom-left Scale Bar & Coordinate Readout */}
      <div className="absolute bottom-4 left-4 z-10 flex flex-wrap items-center gap-3 rounded-lg border border-neutral-200/90 bg-white/92 px-3 py-2 text-xs text-neutral-700 shadow-sm backdrop-blur-sm dark:border-neutral-700/90 dark:bg-[#232327]/92 dark:text-neutral-200">
        <div className="flex items-center gap-2" aria-label={`Map scale ${scaleBar.label}`}>
          <div className="flex flex-col items-start">
            <span className="font-mono text-[11px] font-medium leading-none">
              {scaleBar.label}
            </span>
            <div
              className="mt-1 h-1.5 border-b-2 border-l-2 border-r-2 border-neutral-800 dark:border-neutral-200"
              style={{ width: `${scaleBar.widthPx}px` }}
            />
          </div>
        </div>

        <span aria-hidden="true" className="h-4 w-px bg-neutral-300 dark:bg-neutral-600" />

        <button
          type="button"
          onClick={onToggleCoordFormat}
          title="Toggle coordinate format (Decimal Degrees / DMS)"
          className="flex items-center gap-1.5 font-mono text-[11px] text-neutral-700 hover:text-neutral-950 dark:text-neutral-200 dark:hover:text-white"
        >
          <Crosshair className="h-3.5 w-3.5 text-[#5f9e18] dark:text-[#80cc28]" />
          <span>{formatCoordinate(displayCoord, coordFormat)}</span>
        </button>

        <span aria-hidden="true" className="hidden sm:inline text-neutral-400">·</span>
        <span className="hidden sm:inline font-mono text-[11px] text-neutral-500 dark:text-neutral-400">
          EPSG:4326 · Z{viewport.zoom.toFixed(1)}
        </span>
      </div>
    </div>
  );
};

// Export helper reference to keep TypeScript happy if imported elsewhere
export type { GisFeature };
