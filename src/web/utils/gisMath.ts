import type {
  Coordinate,
  CoordinateFormat,
  GeometryType,
  GisFeature,
  GisLayer,
  GisProject,
  MapViewport,
} from '../types/gis';

const EARTH_RADIUS_M = 6378137;
const TILE_SIZE = 256;
const MAX_LAT = 85.05112878;

export function clampLatitude(lat: number): number {
  return Math.max(-MAX_LAT, Math.min(MAX_LAT, lat));
}

export function normalizeLongitude(lon: number): number {
  let wrapped = ((lon + 180) % 360 + 360) % 360 - 180;
  if (wrapped === -180 && lon > 0) wrapped = 180;
  return wrapped;
}

/**
 * Web Mercator projection: [lon, lat] -> world pixel coordinates at given zoom.
 */
export function lonLatToWorldPx(coord: Coordinate, zoom: number): [number, number] {
  const scale = TILE_SIZE * Math.pow(2, zoom);
  const lon = coord[0];
  const lat = clampLatitude(coord[1]);
  const x = ((lon + 180) / 360) * scale;
  const sinLat = Math.sin((lat * Math.PI) / 180);
  const y = (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * scale;
  return [x, y];
}

export function worldPxToLonLat(px: [number, number], zoom: number): Coordinate {
  const scale = TILE_SIZE * Math.pow(2, zoom);
  const lon = (px[0] / scale) * 360 - 180;
  const n = Math.PI - (2 * Math.PI * px[1]) / scale;
  const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  return [normalizeLongitude(lon), clampLatitude(lat)];
}

export function lonLatToScreen(coord: Coordinate, viewport: MapViewport): [number, number] {
  const [cx, cy] = lonLatToWorldPx(viewport.center, viewport.zoom);
  const [px, py] = lonLatToWorldPx(coord, viewport.zoom);
  return [px - cx + viewport.width / 2, py - cy + viewport.height / 2];
}

export function screenToLonLat(screen: [number, number], viewport: MapViewport): Coordinate {
  const [cx, cy] = lonLatToWorldPx(viewport.center, viewport.zoom);
  const wx = screen[0] - viewport.width / 2 + cx;
  const wy = screen[1] - viewport.height / 2 + cy;
  return worldPxToLonLat([wx, wy], viewport.zoom);
}

export function metersPerPixel(lat: number, zoom: number): number {
  const latRad = (clampLatitude(lat) * Math.PI) / 180;
  return (Math.cos(latRad) * 2 * Math.PI * EARTH_RADIUS_M) / (TILE_SIZE * Math.pow(2, zoom));
}

/**
 * Geodesic Haversine distance between two WGS84 coordinates in meters.
 */
export function haversineDistanceMeters(a: Coordinate, b: Coordinate): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b[1] - a[1]);
  const dLon = toRad(b[0] - a[0]);
  const lat1 = toRad(a[1]);
  const lat2 = toRad(b[1]);

  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function lineLengthMeters(coords: Coordinate[]): number {
  if (coords.length < 2) return 0;
  let total = 0;
  for (let i = 1; i < coords.length; i++) {
    total += haversineDistanceMeters(coords[i - 1], coords[i]);
  }
  return total;
}

/**
 * Geodesic area of a polygon ring in square meters (Chamberlain-Duquette spherical approximation).
 */
export function polygonAreaSqMeters(ring: Coordinate[]): number {
  if (ring.length < 3) return 0;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const closed =
    ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1]
      ? ring
      : [...ring, ring[0]];

  let area = 0;
  for (let i = 0; i < closed.length - 1; i++) {
    const [lon1, lat1] = closed[i];
    const [lon2, lat2] = closed[i + 1];
    area += toRad(lon2 - lon1) * (2 + Math.sin(toRad(lat1)) + Math.sin(toRad(lat2)));
  }
  return Math.abs((area * EARTH_RADIUS_M * EARTH_RADIUS_M) / 2);
}

export function polygonPerimeterMeters(ring: Coordinate[]): number {
  if (ring.length < 2) return 0;
  let total = lineLengthMeters(ring);
  if (ring.length >= 3) {
    total += haversineDistanceMeters(ring[ring.length - 1], ring[0]);
  }
  return total;
}

export function formatDistance(meters: number): string {
  if (!Number.isFinite(meters) || meters < 0) return '0 m';
  if (meters < 1000) {
    return meters < 10 ? `${meters.toFixed(1)} m` : `${Math.round(meters)} m`;
  }
  return `${(meters / 1000).toFixed(2)} km`;
}

export function formatArea(sqMeters: number): string {
  if (!Number.isFinite(sqMeters) || sqMeters < 0) return '0 m²';
  if (sqMeters < 10000) {
    return `${Math.round(sqMeters).toLocaleString('en-US')} m²`;
  }
  if (sqMeters < 1_000_000) {
    return `${(sqMeters / 10000).toFixed(2)} ha`;
  }
  return `${(sqMeters / 1_000_000).toFixed(2)} km²`;
}

function toDms(value: number, posHemisphere: string, negHemisphere: string): string {
  const hemisphere = value >= 0 ? posHemisphere : negHemisphere;
  const abs = Math.abs(value);
  const deg = Math.floor(abs);
  const minFloat = (abs - deg) * 60;
  const min = Math.floor(minFloat);
  const sec = (minFloat - min) * 60;
  return `${deg}°${String(min).padStart(2, '0')}′${sec.toFixed(1).padStart(4, '0')}″${hemisphere}`;
}

export function formatCoordinate(
  coord: Coordinate,
  format: CoordinateFormat = 'DD'
): string {
  const [lon, lat] = coord;
  if (format === 'DMS') {
    return `${toDms(lat, 'N', 'S')}  ${toDms(lon, 'E', 'W')}`;
  }
  return `${lat.toFixed(5)}°, ${lon.toFixed(5)}°`;
}

export function computeScaleBar(
  lat: number,
  zoom: number,
  maxWidthPx = 120
): { label: string; widthPx: number; meters: number } {
  const mpp = metersPerPixel(lat, zoom);
  const maxMeters = mpp * maxWidthPx;
  const steps = [
    1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000,
    100000, 200000, 500000, 1000000, 2000000, 5000000,
  ];
  let chosen = steps[0];
  for (const s of steps) {
    if (s <= maxMeters) {
      chosen = s;
    } else {
      break;
    }
  }
  const widthPx = Math.max(24, Math.round(chosen / mpp));
  const label = chosen >= 1000 ? `${chosen / 1000} km` : `${chosen} m`;
  return { label, widthPx, meters: chosen };
}

export function computeFeatureCentroid(feature: GisFeature): Coordinate {
  if (feature.coordinates.length === 0) return [0, 0];
  if (feature.geometryType === 'Point') return feature.coordinates[0];
  let sumLon = 0;
  let sumLat = 0;
  for (const [lon, lat] of feature.coordinates) {
    sumLon += lon;
    sumLat += lat;
  }
  return [sumLon / feature.coordinates.length, sumLat / feature.coordinates.length];
}

export function computeBoundsCenterAndZoom(
  coords: Coordinate[],
  viewportWidth: number,
  viewportHeight: number
): { center: Coordinate; zoom: number } | null {
  if (coords.length === 0) return null;
  let minLon = Infinity;
  let maxLon = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;

  for (const [lon, lat] of coords) {
    if (lon < minLon) minLon = lon;
    if (lon > maxLon) maxLon = lon;
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
  }

  const center: Coordinate = [(minLon + maxLon) / 2, (minLat + maxLat) / 2];
  if (coords.length === 1 || (maxLon - minLon < 1e-6 && maxLat - minLat < 1e-6)) {
    return { center, zoom: 16 };
  }

  const usableW = Math.max(200, viewportWidth * 0.72);
  const usableH = Math.max(200, viewportHeight * 0.72);
  const lonFrac = Math.max(1e-6, (maxLon - minLon) / 360);
  const [_, minY] = lonLatToWorldPx([0, maxLat], 0);
  const [__, maxY] = lonLatToWorldPx([0, minLat], 0);
  const latFrac = Math.max(1e-6, Math.abs(maxY - minY) / TILE_SIZE);

  const zoomX = Math.log2(usableW / (TILE_SIZE * lonFrac));
  const zoomY = Math.log2(usableH / (TILE_SIZE * latFrac));
  const zoom = Math.max(2, Math.min(18, Math.min(zoomX, zoomY)));
  return { center, zoom };
}

function pointToSegmentDistance(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function pointInPolygon(px: number, py: number, pts: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i];
    const [xj, yj] = pts[j];
    const intersect =
      yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Hit-tests visible vector layers in draw priority order: Points -> LineStrings -> Polygons.
 */
export function hitTestFeature(
  screenX: number,
  screenY: number,
  layers: GisLayer[],
  viewport: MapViewport,
  tolerancePx = 14
): { layer: GisLayer; feature: GisFeature } | null {
  const visibleLayers = layers.filter((l) => l.visible);

  // 1. Points first (highest priority)
  for (const layer of visibleLayers) {
    if (layer.geometryType !== 'Point') continue;
    for (const feature of layer.features) {
      if (feature.coordinates.length === 0) continue;
      const [fx, fy] = lonLatToScreen(feature.coordinates[0], viewport);
      if (Math.hypot(screenX - fx, screenY - fy) <= tolerancePx) {
        return { layer, feature };
      }
    }
  }

  // 2. Lines second
  for (const layer of visibleLayers) {
    if (layer.geometryType !== 'LineString') continue;
    for (const feature of layer.features) {
      const pts = feature.coordinates.map((c) => lonLatToScreen(c, viewport));
      for (let i = 1; i < pts.length; i++) {
        const d = pointToSegmentDistance(
          screenX,
          screenY,
          pts[i - 1][0],
          pts[i - 1][1],
          pts[i][0],
          pts[i][1]
        );
        if (d <= tolerancePx * 0.8) {
          return { layer, feature };
        }
      }
    }
  }

  // 3. Polygons last
  for (const layer of visibleLayers) {
    if (layer.geometryType !== 'Polygon') continue;
    for (const feature of layer.features) {
      if (feature.coordinates.length < 3) continue;
      const pts = feature.coordinates.map((c) => lonLatToScreen(c, viewport));
      if (pointInPolygon(screenX, screenY, pts)) {
        return { layer, feature };
      }
    }
  }

  return null;
}

/**
 * Parses coordinate queries such as "46.9480, 7.4474" or "46.9480 7.4474" (lat, lon).
 */
export function parseCoordinateSearch(query: string): Coordinate | null {
  const cleaned = query.trim();
  const match = cleaned.match(
    /^(-?\d{1,2}(?:\.\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)$/
  );
  if (!match) return null;
  const lat = Number.parseFloat(match[1]);
  const lon = Number.parseFloat(match[2]);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  if (lat < -85 || lat > 85 || lon < -180 || lon > 180) return null;
  return [lon, lat];
}

export function exportProjectToGeoJSON(project: GisProject): string {
  const features = project.layers.flatMap((layer) =>
    layer.features.map((f) => {
      let geometry: { type: GeometryType; coordinates: unknown };
      if (f.geometryType === 'Point') {
        geometry = { type: 'Point', coordinates: f.coordinates[0] ?? [0, 0] };
      } else if (f.geometryType === 'LineString') {
        geometry = { type: 'LineString', coordinates: f.coordinates };
      } else {
        const ring =
          f.coordinates.length > 0 &&
          (f.coordinates[0][0] !== f.coordinates[f.coordinates.length - 1][0] ||
            f.coordinates[0][1] !== f.coordinates[f.coordinates.length - 1][1])
            ? [...f.coordinates, f.coordinates[0]]
            : f.coordinates;
        geometry = { type: 'Polygon', coordinates: [ring] };
      }

      return {
        type: 'Feature',
        id: f.id,
        properties: {
          ...f.properties,
          _qfield_layer: layer.name,
          _updated_at: f.updatedAt,
        },
        geometry,
      };
    })
  );

  return JSON.stringify(
    {
      type: 'FeatureCollection',
      name: project.title,
      crs: { type: 'name', properties: { name: project.crs } },
      features,
    },
    null,
    2
  );
}

export function importGeoJSONToLayer(
  rawJson: string,
  layerName: string
): { layer?: GisLayer; error?: string } {
  try {
    const parsed = JSON.parse(rawJson) as {
      type?: string;
      features?: Array<{
        id?: string | number;
        geometry?: { type?: string; coordinates?: unknown };
        properties?: Record<string, unknown>;
      }>;
    };

    if (!parsed || parsed.type !== 'FeatureCollection' || !Array.isArray(parsed.features)) {
      return { error: 'Expected a GeoJSON FeatureCollection with a features array.' };
    }

    const validFeatures: GisFeature[] = [];
    let detectedType: GeometryType | null = null;
    const propertyKeys = new Set<string>();
    const layerId = `imported-${Date.now()}`;
    const now = new Date().toISOString();

    for (let i = 0; i < parsed.features.length; i++) {
      const f = parsed.features[i];
      const geomType = f.geometry?.type;
      if (geomType !== 'Point' && geomType !== 'LineString' && geomType !== 'Polygon') {
        continue;
      }
      if (!detectedType) detectedType = geomType;
      if (geomType !== detectedType) continue;

      let coords: Coordinate[] = [];
      if (geomType === 'Point') {
        const c = f.geometry?.coordinates as number[];
        if (Array.isArray(c) && c.length >= 2) coords = [[Number(c[0]), Number(c[1])]];
      } else if (geomType === 'LineString') {
        const arr = f.geometry?.coordinates as number[][];
        if (Array.isArray(arr)) {
          coords = arr
            .filter((c) => Array.isArray(c) && c.length >= 2)
            .map((c) => [Number(c[0]), Number(c[1])]);
        }
      } else if (geomType === 'Polygon') {
        const rings = f.geometry?.coordinates as number[][][];
        if (Array.isArray(rings) && Array.isArray(rings[0])) {
          coords = rings[0]
            .filter((c) => Array.isArray(c) && c.length >= 2)
            .map((c) => [Number(c[0]), Number(c[1])]);
        }
      }

      if (coords.length === 0) continue;

      const props: Record<string, string | number | boolean> = {};
      if (f.properties && typeof f.properties === 'object') {
        for (const [k, v] of Object.entries(f.properties)) {
          if (k.startsWith('_qfield')) continue;
          if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
            props[k] = v;
            propertyKeys.add(k);
          }
        }
      }
      if (!props.name) {
        props.name = `${layerName} #${validFeatures.length + 1}`;
        propertyKeys.add('name');
      }

      validFeatures.push({
        id: f.id ? String(f.id) : `${layerId}-f-${i + 1}`,
        layerId,
        geometryType: detectedType,
        coordinates: coords,
        properties: props,
        createdAt: now,
        updatedAt: now,
      });
    }

    if (!detectedType || validFeatures.length === 0) {
      return {
        error: 'No valid Point, LineString, or Polygon features found in GeoJSON.',
      };
    }

    const fields = Array.from(propertyKeys).map((key) => ({
      key,
      label: key.charAt(0).toUpperCase() + key.slice(1).replace(/_/g, ' '),
      type: 'text' as const,
      required: key === 'name',
    }));

    return {
      layer: {
        id: layerId,
        name: layerName.trim() || 'Imported GeoJSON',
        geometryType: detectedType,
        visible: true,
        readOnly: false,
        opacity: 0.9,
        color: '#4a6fae',
        strokeColor: '#2c4a7c',
        fields,
        features: validFeatures,
        description: `Imported ${validFeatures.length} ${detectedType} features from GeoJSON.`,
      },
    };
  } catch {
    return { error: 'Invalid JSON syntax. Please select a valid .geojson or .json file.' };
  }
}
