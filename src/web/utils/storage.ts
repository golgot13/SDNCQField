import type { CoordinateFormat, GisProject } from '../types/gis';
import { SAMPLE_PROJECTS } from '../data/sampleProjects';

const STORAGE_KEY_PROJECTS = 'qfield_web_projects_v1';
const STORAGE_KEY_ACTIVE_PROJECT = 'qfield_web_active_project_v1';
const STORAGE_KEY_PREFS = 'qfield_web_prefs_v1';

export interface AppPreferences {
  darkMode: boolean;
  coordFormat: CoordinateFormat;
  showGrid: boolean;
}

export function loadProjects(): GisProject[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_PROJECTS);
    if (!raw) return structuredClone(SAMPLE_PROJECTS);
    const parsed = JSON.parse(raw) as GisProject[];
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return structuredClone(SAMPLE_PROJECTS);
    }
    return parsed;
  } catch {
    return structuredClone(SAMPLE_PROJECTS);
  }
}

export function saveProjects(projects: GisProject[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY_PROJECTS, JSON.stringify(projects));
  } catch {
    // Ignore storage quota errors in private contexts
  }
}

export function loadActiveProjectId(projects: GisProject[]): string {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY_ACTIVE_PROJECT);
    if (saved && projects.some((p) => p.id === saved)) {
      return saved;
    }
  } catch {
    // ignore
  }
  return projects[0]?.id ?? SAMPLE_PROJECTS[0].id;
}

export function saveActiveProjectId(id: string): void {
  try {
    window.localStorage.setItem(STORAGE_KEY_ACTIVE_PROJECT, id);
  } catch {
    // ignore
  }
}

export function loadPreferences(): AppPreferences {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_PREFS);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppPreferences>;
      return {
        darkMode: Boolean(parsed.darkMode),
        coordFormat: parsed.coordFormat === 'DMS' ? 'DMS' : 'DD',
        showGrid: parsed.showGrid !== false,
      };
    }
  } catch {
    // ignore
  }
  return {
    darkMode: false,
    coordFormat: 'DD',
    showGrid: true,
  };
}

export function savePreferences(prefs: AppPreferences): void {
  try {
    window.localStorage.setItem(STORAGE_KEY_PREFS, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}

export function resetAllProjects(): GisProject[] {
  const fresh = structuredClone(SAMPLE_PROJECTS);
  saveProjects(fresh);
  saveActiveProjectId(fresh[0].id);
  return fresh;
}
