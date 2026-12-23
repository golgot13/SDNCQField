export type GeometryType = 'Point' | 'LineString' | 'Polygon';

export type Coordinate = [number, number]; // [longitude, latitude] in WGS84 (EPSG:4326)

export interface FieldSchema {
  key: string;
  label: string;
  type: 'text' | 'number' | 'select' | 'boolean' | 'date' | 'textarea';
  required?: boolean;
  options?: string[];
  unit?: string;
  placeholder?: string;
}

export interface GisFeature {
  id: string;
  layerId: string;
  geometryType: GeometryType;
  /** Point: [coord], LineString: coords[], Polygon: exterior ring coords[] */
  coordinates: Coordinate[];
  properties: Record<string, string | number | boolean>;
  createdAt: string;
  updatedAt: string;
}

export interface GisLayer {
  id: string;
  name: string;
  geometryType: GeometryType;
  visible: boolean;
  readOnly: boolean;
  opacity: number;
  color: string;
  strokeColor: string;
  fields: FieldSchema[];
  features: GisFeature[];
  description?: string;
}

export interface SpatialBookmark {
  id: string;
  name: string;
  group: string;
  color: string;
  center: Coordinate;
  zoom: number;
  createdAt: string;
}

export type MapThemeId = 'field-survey' | 'topo-relief' | 'high-contrast';

export interface GisProject {
  id: string;
  title: string;
  subtitle: string;
  region: string;
  crs: string;
  thumbnail: string;
  defaultCenter: Coordinate;
  defaultZoom: number;
  mapTheme: MapThemeId;
  layers: GisLayer[];
  bookmarks: SpatialBookmark[];
  lastModified: string;
}

export interface MapViewport {
  center: Coordinate;
  zoom: number;
  width: number;
  height: number;
}

export type WorkspaceMode = 'browse' | 'digitize' | 'measure';

export type CoordinateFormat = 'DD' | 'DMS';

export interface GnssPosition {
  active: boolean;
  coordinate: Coordinate;
  altitudeMeters: number;
  horizontalAccuracyMeters: number;
  hdop: number;
  satellitesUsed: number;
  satellitesInView: number;
  speedMps: number;
  headingDeg: number;
  fixQuality: 'RTK Fixed' | 'DGPS' | '3D Fix';
  tracking: boolean;
  trackPoints: Coordinate[];
}

export interface LocatorResult {
  id: string;
  kind: 'feature' | 'bookmark' | 'coordinate';
  title: string;
  subtitle: string;
  layerId?: string;
  featureId?: string;
  coordinate: Coordinate;
  zoom?: number;
}
