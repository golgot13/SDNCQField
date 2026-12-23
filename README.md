# QField Web

A browser-based field GIS workspace modeled on **QField for QGIS**, rebuilt with React, TypeScript, Vite, and Tailwind CSS to run natively in web environments.

## Ported Features

- **Interactive Vector GIS Canvas**: High-DPI Web Mercator (EPSG:3857) / WGS84 (EPSG:4326) map renderer with pan, cursor-anchored zoom, coordinate graticule, north indicator, dynamic metric scale bar, and collision-avoided cartographic labels.
- **Bundled QField Sample Projects**: Includes QField's three sample workspaces — *Bee Farming Sample Project*, *Wastewater Management Sample Project*, and *Live QField Users Survey* — with project switching and local browser persistence (`localStorage`).
- **Dashboard & Layer Tree**: Toggle layer visibility, zoom to layer extent, inspect read-only vs. editable layers, expand layer feature lists, and switch Map Themes (*Field Survey*, *Topographic Relief*, *High Contrast Sunlight*).
- **Browse, Identify & Attribute Editing**: Click features on the map or in the layer tree to inspect geometry metrics and edit typed attributes with required-field validation and inline deletion.
- **Field Digitizing**: Capture new Point, LineString, and Polygon features using map clicks or the center coordinate crosshair with live rubberband preview and undo support.
- **Measuring Tool**: Calculate geodesic Haversine path distances, polygon perimeters, and spherical areas in metric units (`m`, `km`, `m²`, `ha`, `km²`).
- **GNSS Positioning & Track Recording**: Simulated field GNSS receiver with live accuracy circle, heading wedge, telemetry metrics, and polyline track recording.
- **Spatial Bookmarks, Locator Omnibox & GeoJSON I/O**: Search across features, bookmarks, or `lat, lon` coordinates; save color-coded spatial bookmarks; import and export GeoJSON layers.

## Limitations (Not Applicable in Browser Runtime)

- Native C++ / Qt / QGIS binary project loading (`.qgs` / `.qgz` / GeoPackage SQLite) and native Bluetooth/NTRIP hardware GNSS receivers are replaced by GeoJSON import/export and a simulated GNSS receiver.
- QFieldCloud remote sync is omitted; all edits persist locally in `localStorage`.

## Development

```bash
npm install
npm run dev
```
