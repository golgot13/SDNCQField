import React, { useMemo, useRef, useState } from 'react';
import type { GisProject, LocatorResult } from '../types/gis';
import { computeFeatureCentroid, parseCoordinateSearch } from '../utils/gisMath';
import {
  Bookmark,
  FolderOpen,
  MapPin,
  Menu,
  Moon,
  Navigation,
  Search,
  Sun,
  X,
} from 'lucide-react';

interface TopBarProps {
  project: GisProject;
  darkMode: boolean;
  gnssActive: boolean;
  bookmarksOpen: boolean;
  gnssOpen: boolean;
  onToggleSidebar: () => void;
  onOpenProjects: () => void;
  onToggleDarkMode: () => void;
  onToggleBookmarks: () => void;
  onToggleGnssPanel: () => void;
  onSelectLocatorResult: (result: LocatorResult) => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  project,
  darkMode,
  gnssActive,
  bookmarksOpen,
  gnssOpen,
  onToggleSidebar,
  onOpenProjects,
  onToggleDarkMode,
  onToggleBookmarks,
  onToggleGnssPanel,
  onSelectLocatorResult,
}) => {
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const results = useMemo<LocatorResult[]>(() => {
    const q = query.trim();
    if (!q) return [];
    const out: LocatorResult[] = [];

    // 1. Coordinate jump (QfGotoLocatorFilter)
    const parsedCoord = parseCoordinateSearch(q);
    if (parsedCoord) {
      out.push({
        id: 'goto-coord',
        kind: 'coordinate',
        title: `Go to ${parsedCoord[1].toFixed(5)}°, ${parsedCoord[0].toFixed(5)}°`,
        subtitle: 'WGS84 Coordinate Jump',
        coordinate: parsedCoord,
        zoom: 16,
      });
    }

    const lower = q.toLowerCase();

    // 2. Bookmarks
    for (const bm of project.bookmarks) {
      if (
        bm.name.toLowerCase().includes(lower) ||
        bm.group.toLowerCase().includes(lower)
      ) {
        out.push({
          id: `bm-${bm.id}`,
          kind: 'bookmark',
          title: bm.name,
          subtitle: `Bookmark · ${bm.group}`,
          coordinate: bm.center,
          zoom: bm.zoom,
        });
      }
    }

    // 3. Layer features
    for (const layer of project.layers) {
      for (const feat of layer.features) {
        const name = String(feat.properties.name ?? '');
        const matchProp = Object.values(feat.properties).some((v) =>
          String(v).toLowerCase().includes(lower)
        );
        if (name.toLowerCase().includes(lower) || matchProp) {
          out.push({
            id: `feat-${feat.id}`,
            kind: 'feature',
            title: name || feat.id,
            subtitle: `${layer.name} · ${layer.geometryType}`,
            layerId: layer.id,
            featureId: feat.id,
            coordinate: computeFeatureCentroid(feat),
            zoom: 16.5,
          });
        }
        if (out.length >= 10) break;
      }
      if (out.length >= 10) break;
    }

    return out;
  }, [query, project]);

  const handleChoose = (res: LocatorResult) => {
    onSelectLocatorResult(res);
    setQuery('');
    setFocused(false);
    setMobileSearchOpen(false);
    inputRef.current?.blur();
  };

  const renderSearchDropdown = () =>
    focused &&
    query.trim().length > 0 && (
      <div
        role="listbox"
        aria-label="Locator results"
        className="absolute left-0 right-0 top-11 z-40 max-h-72 overflow-y-auto rounded-lg border border-neutral-200 bg-white py-1 shadow-lg dark:border-neutral-700 dark:bg-[#242428]"
      >
        {results.length === 0 ? (
          <div className="px-3 py-3 text-xs text-neutral-500 dark:text-neutral-400">
            No matching features or bookmarks. Try entering coordinates like 46.945, 7.781.
          </div>
        ) : (
          results.map((res) => (
            <button
              key={res.id}
              type="button"
              role="option"
              onMouseDown={(e) => {
                e.preventDefault();
                handleChoose(res);
              }}
              className="flex w-full items-center gap-2.5 px-3 py-2 text-left transition-colors hover:bg-neutral-100 dark:hover:bg-neutral-800"
            >
              {res.kind === 'bookmark' ? (
                <Bookmark className="h-4 w-4 shrink-0 text-[#ffa500]" />
              ) : res.kind === 'coordinate' ? (
                <Navigation className="h-4 w-4 shrink-0 text-[#2374b5]" />
              ) : (
                <MapPin className="h-4 w-4 shrink-0 text-[#5f9e18] dark:text-[#80cc28]" />
              )}
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium text-neutral-900 dark:text-neutral-100">
                  {res.title}
                </div>
                <div className="truncate text-xs text-neutral-500 dark:text-neutral-400">
                  {res.subtitle}
                </div>
              </div>
            </button>
          ))
        )}
      </div>
    );

  return (
    <header className="relative z-30 shrink-0 border-b border-neutral-200 bg-white dark:border-neutral-800 dark:bg-[#1c1b1f]">
      <div className="flex h-14 items-center justify-between gap-2 sm:gap-4 px-2.5 sm:px-4">
        {/* Zone 1: Brand + Active Project Breadcrumb */}
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            aria-label="Toggle dashboard sidebar"
            onClick={onToggleSidebar}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-neutral-700 transition-colors hover:bg-neutral-100 focus-visible:outline-2 focus-visible:outline-[#80cc28] lg:hidden dark:text-neutral-200 dark:hover:bg-neutral-800"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="flex items-center gap-2 shrink-0">
            <img
              src="/assets/qfield_logo.svg"
              alt="QField"
              className="h-7 w-7 shrink-0"
            />
            <span className="font-display text-base font-bold tracking-tight text-neutral-900 whitespace-nowrap dark:text-white">
              QField
            </span>
          </div>

          <span
            aria-hidden="true"
            className="hidden md:inline text-neutral-300 dark:text-neutral-600"
          >
            /
          </span>

          <span
            className="hidden md:inline truncate max-w-[180px] lg:max-w-[240px] text-sm font-medium text-neutral-600 dark:text-neutral-300"
            title={project.title}
          >
            {project.title}
          </span>
        </div>

        {/* Zone 2: QField Locator Omnibox (inline on sm+, toggleable on mobile) */}
        <div className="relative hidden sm:block flex-1 max-w-md">
          <div className="relative flex items-center">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 h-4 w-4 text-neutral-400"
            />
            <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onFocus={() => setFocused(true)}
              onBlur={() => setTimeout(() => setFocused(false), 160)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && results.length > 0) {
                  e.preventDefault();
                  handleChoose(results[0]);
                } else if (e.key === 'Escape') {
                  setQuery('');
                  setFocused(false);
                }
              }}
              aria-label="Search features, bookmarks, or coordinates"
              placeholder="Search features, bookmarks, or lat, lon..."
              className="h-9 w-full rounded-lg border border-neutral-200 bg-neutral-50 pl-9 pr-8 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-[#80cc28] focus:bg-white focus:outline-none dark:border-neutral-700 dark:bg-[#26262a] dark:text-neutral-100 dark:placeholder:text-neutral-500 dark:focus:border-[#80cc28]"
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setQuery('')}
                className="absolute right-2 flex h-6 w-6 items-center justify-center rounded text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          {renderSearchDropdown()}
        </div>

        {/* Zone 3: Field Tools & Primary Projects Action */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            aria-label="Toggle search bar"
            aria-expanded={mobileSearchOpen}
            onClick={() => setMobileSearchOpen((v) => !v)}
            className={`flex h-9 w-9 items-center justify-center rounded-lg sm:hidden transition-colors ${
              mobileSearchOpen
                ? 'bg-neutral-100 text-neutral-900 dark:bg-neutral-800 dark:text-white'
                : 'text-neutral-600 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-800'
            }`}
          >
            <Search className="h-4 w-4" />
          </button>

          <button
            type="button"
            aria-label="GNSS positioning panel"
            aria-pressed={gnssOpen}
            onClick={onToggleGnssPanel}
            title="GNSS Positioning & Track Recorder"
            className={`flex h-9 items-center gap-1.5 rounded-lg px-2 sm:px-2.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-[#80cc28] ${
              gnssOpen || gnssActive
                ? 'bg-[#2374b5]/15 text-[#1c5d91] dark:bg-[#64b5f6]/20 dark:text-[#8ac7fa]'
                : 'text-neutral-600 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-800'
            }`}
          >
            <Navigation className="h-4 w-4" />
            <span className="hidden md:inline">GNSS</span>
          </button>

          <button
            type="button"
            aria-label="Spatial bookmarks panel"
            aria-pressed={bookmarksOpen}
            onClick={onToggleBookmarks}
            title="Spatial Bookmarks"
            className={`flex h-9 items-center gap-1.5 rounded-lg px-2 sm:px-2.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-[#80cc28] ${
              bookmarksOpen
                ? 'bg-[#80cc28]/15 text-[#43730e] dark:text-[#9ce04d]'
                : 'text-neutral-600 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-800'
            }`}
          >
            <Bookmark className="h-4 w-4" />
            <span className="hidden md:inline">Bookmarks</span>
          </button>

          <button
            type="button"
            aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
            onClick={onToggleDarkMode}
            title={darkMode ? 'Light theme' : 'Dark theme'}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-neutral-600 transition-colors hover:bg-neutral-100 focus-visible:outline-2 focus-visible:outline-[#80cc28] dark:text-neutral-300 dark:hover:bg-neutral-800"
          >
            {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={onOpenProjects}
            className="ml-0.5 flex h-9 items-center gap-1.5 rounded-lg bg-[#80cc28] px-3 sm:px-3.5 text-xs font-semibold text-[#132104] whitespace-nowrap shrink-0 transition-colors hover:bg-[#71b920] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#80cc28]"
          >
            <FolderOpen className="h-3.5 w-3.5" />
            <span>Projects</span>
          </button>
        </div>
      </div>

      {/* Collapsible Mobile Search Drawer */}
      {mobileSearchOpen && (
        <div className="relative border-t border-neutral-200 px-3 py-2 sm:hidden dark:border-neutral-800">
          <div className="relative flex items-center">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 h-4 w-4 text-neutral-400"
            />
            <input
              type="search"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onFocus={() => setFocused(true)}
              onBlur={() => setTimeout(() => setFocused(false), 160)}
              aria-label="Mobile search features, bookmarks, or coordinates"
              placeholder="Search features, bookmarks, or lat, lon..."
              className="h-9 w-full rounded-lg border border-neutral-200 bg-neutral-50 pl-9 pr-8 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-[#80cc28] focus:bg-white focus:outline-none dark:border-neutral-700 dark:bg-[#26262a] dark:text-neutral-100"
            />
            {query && (
              <button
                type="button"
                aria-label="Clear mobile search"
                onClick={() => setQuery('')}
                className="absolute right-2 flex h-6 w-6 items-center justify-center rounded text-neutral-400"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          {renderSearchDropdown()}
        </div>
      )}
    </header>
  );
};
