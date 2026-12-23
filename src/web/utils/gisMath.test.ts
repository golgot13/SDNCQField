import test from 'node:test';
import assert from 'node:assert/strict';
import {
  lonLatToScreen,
  screenToLonLat,
  haversineDistanceMeters,
  lineLengthMeters,
  polygonAreaSqMeters,
  formatDistance,
  formatArea,
  formatCoordinate,
  computeScaleBar,
  hitTestFeature,
  parseCoordinateSearch,
  exportProjectToGeoJSON,
  importGeoJSONToLayer,
} from './gisMath';
import type { GisLayer, GisProject, MapViewport } from '../types/gis';

test('Web Mercator projection round-trips coordinates accurately', () => {
  const viewport: MapViewport = {
    center: [7.4474, 46.948],
    zoom: 15,
    width: 1000,
    height: 700,
  };
  const input: [number, number] = [7.4521, 46.9512];
  const screen = lonLatToScreen(input, viewport);
  const output = screenToLonLat(screen, viewport);

  assert.ok(Math.abs(output[0] - input[0]) < 1e-6);
  assert.ok(Math.abs(output[1] - input[1]) < 1e-6);
});

test('Haversine distance calculates accurate geodesic distances', () => {
  // Bern to Zurich (~95 km)
  const dist = haversineDistanceMeters([7.4474, 46.948], [8.5417, 47.3769]);
  assert.ok(dist > 94000 && dist < 97000, `Expected ~95km, got ${dist}`);

  const multiLen = lineLengthMeters([
    [7.4474, 46.948],
    [7.4474, 46.949],
    [7.4484, 46.949],
  ]);
  assert.ok(multiLen > 180 && multiLen < 200);
});

test('Polygon area calculates accurate field area in square meters', () => {
  // ~100m x 100m box near equator
  const deg = 0.0009; // ~100m
  const area = polygonAreaSqMeters([
    [0, 0],
    [deg, 0],
    [deg, deg],
    [0, deg],
  ]);
  assert.ok(area > 9500 && area < 10500, `Expected ~10000 m2, got ${area}`);
});

test('Formatting helpers render clean metric and coordinate strings', () => {
  assert.equal(formatDistance(425), '425 m');
  assert.equal(formatDistance(1540), '1.54 km');
  assert.equal(formatArea(2400), '2,400 m²');
  assert.equal(formatArea(25000), '2.50 ha');
  assert.equal(formatCoordinate([7.4474, 46.948], 'DD'), '46.94800°, 7.44740°');
  assert.ok(formatCoordinate([7.4474, 46.948], 'DMS').includes('46°56′'));
});

test('Scale bar picks clean cartographic steps', () => {
  const bar = computeScaleBar(46.948, 15, 120);
  assert.ok(bar.widthPx >= 24 && bar.widthPx <= 125);
  assert.match(bar.label, /^\d+ (m|km)$/);
});

test('Coordinate locator parser validates lat, lon pairs', () => {
  assert.deepEqual(parseCoordinateSearch('46.9480, 7.4474'), [7.4474, 46.948]);
  assert.deepEqual(parseCoordinateSearch('-33.8688 151.2093'), [151.2093, -33.8688]);
  assert.equal(parseCoordinateSearch('not coordinates'), null);
  assert.equal(parseCoordinateSearch('95.0, 10.0'), null);
});

test('Hit testing prioritizes points over polygons and respects visibility', () => {
  const viewport: MapViewport = {
    center: [7.45, 46.95],
    zoom: 15,
    width: 800,
    height: 600,
  };
  const layers: GisLayer[] = [
    {
      id: 'poly-layer',
      name: 'Zones',
      geometryType: 'Polygon',
      visible: true,
      readOnly: false,
      opacity: 0.4,
      color: '#80cc28',
      strokeColor: '#558b1a',
      fields: [],
      features: [
        {
          id: 'p1',
          layerId: 'poly-layer',
          geometryType: 'Polygon',
          coordinates: [
            [7.445, 46.945],
            [7.455, 46.945],
            [7.455, 46.955],
            [7.445, 46.955],
          ],
          properties: { name: 'Zone A' },
          createdAt: '',
          updatedAt: '',
        },
      ],
    },
    {
      id: 'pt-layer',
      name: 'Hives',
      geometryType: 'Point',
      visible: true,
      readOnly: false,
      opacity: 1,
      color: '#ffa500',
      strokeColor: '#000',
      fields: [],
      features: [
        {
          id: 'h1',
          layerId: 'pt-layer',
          geometryType: 'Point',
          coordinates: [[7.45, 46.95]],
          properties: { name: 'Hive 1' },
          createdAt: '',
          updatedAt: '',
        },
      ],
    },
  ];

  // Center of viewport hits the Point first
  const hit1 = hitTestFeature(400, 300, layers, viewport);
  assert.equal(hit1?.feature.id, 'h1');

  // Hiding Point layer falls through to Polygon
  layers[1].visible = false;
  const hit2 = hitTestFeature(400, 300, layers, viewport);
  assert.equal(hit2?.feature.id, 'p1');
});

test('GeoJSON export and import round-trip preserves features and validates errors', () => {
  const project: GisProject = {
    id: 'test-proj',
    title: 'Test Survey',
    subtitle: 'Demo',
    region: 'Bern',
    crs: 'EPSG:4326',
    thumbnail: '',
    defaultCenter: [7.45, 46.95],
    defaultZoom: 15,
    mapTheme: 'field-survey',
    bookmarks: [],
    lastModified: '2026-12-22T00:00:00Z',
    layers: [
      {
        id: 'l1',
        name: 'Points',
        geometryType: 'Point',
        visible: true,
        readOnly: false,
        opacity: 1,
        color: '#80cc28',
        strokeColor: '#333',
        fields: [{ key: 'name', label: 'Name', type: 'text', required: true }],
        features: [
          {
            id: 'f1',
            layerId: 'l1',
            geometryType: 'Point',
            coordinates: [[7.45, 46.95]],
            properties: { name: 'Station Alpha', status: 'Active' },
            createdAt: '2026-12-22T00:00:00Z',
            updatedAt: '2026-12-22T00:00:00Z',
          },
        ],
      },
    ],
  };

  const exported = exportProjectToGeoJSON(project);
  const imported = importGeoJSONToLayer(exported, 'Imported Points');
  assert.equal(imported.error, undefined);
  assert.equal(imported.layer?.features.length, 1);
  assert.equal(imported.layer?.features[0].properties.name, 'Station Alpha');

  const bad = importGeoJSONToLayer('{invalid json', 'Bad');
  assert.ok(bad.error);
});
