import React from 'react';
import type { GisProject } from '../types/gis';
import { Check, FolderOpen, RotateCcw, X } from 'lucide-react';

interface ProjectsModalProps {
  open: boolean;
  projects: GisProject[];
  activeProjectId: string;
  onSelectProject: (projectId: string) => void;
  onResetSamples: () => void;
  onClose: () => void;
}

export const ProjectsModal: React.FC<ProjectsModalProps> = ({
  open,
  projects,
  activeProjectId,
  onSelectProject,
  onResetSamples,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="projects-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
    >
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-2xl dark:border-neutral-700 dark:bg-[#1c1b1f]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-4 dark:border-neutral-800">
          <div className="flex items-center gap-3">
            <img src="/assets/qfield_logo.svg" alt="" className="h-8 w-8" />
            <div>
              <h2
                id="projects-modal-title"
                className="font-display text-base font-bold text-neutral-900 dark:text-white"
              >
                QField Projects
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Open a bundled field survey project or switch workspaces
              </p>
            </div>
          </div>

          <button
            type="button"
            aria-label="Close projects dialog"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Project Cards */}
        <div className="flex-1 overflow-y-auto p-5">
          <div className="grid gap-4 sm:grid-cols-3">
            {projects.map((proj) => {
              const isActive = proj.id === activeProjectId;
              const featureCount = proj.layers.reduce((s, l) => s + l.features.length, 0);

              return (
                <button
                  key={proj.id}
                  type="button"
                  onClick={() => {
                    onSelectProject(proj.id);
                    onClose();
                  }}
                  className={`group flex flex-col overflow-hidden rounded-xl border text-left transition-all focus-visible:outline-2 focus-visible:outline-[#80cc28] ${
                    isActive
                      ? 'border-[#80cc28] bg-[#80cc28]/6 ring-1 ring-[#80cc28]'
                      : 'border-neutral-200 bg-white hover:border-neutral-300 dark:border-neutral-700 dark:bg-[#242428] dark:hover:border-neutral-600'
                  }`}
                >
                  <div className="relative h-32 w-full overflow-hidden bg-neutral-200 dark:bg-neutral-800">
                    <img
                      src={proj.thumbnail}
                      alt={proj.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
                    {isActive && (
                      <span className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-md bg-[#80cc28] px-2 py-0.5 text-[11px] font-semibold text-[#132104]">
                        <Check className="h-3 w-3" /> Active
                      </span>
                    )}
                    <span className="absolute bottom-2 left-2.5 text-[11px] font-medium text-white/95">
                      {proj.region}
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col p-3.5">
                    <h3 className="font-display text-sm font-semibold text-neutral-900 dark:text-white">
                      {proj.title}
                    </h3>
                    <p className="mt-1 line-clamp-2 flex-1 text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
                      {proj.subtitle}
                    </p>
                    <div className="mt-3 flex items-center gap-1.5 border-t border-neutral-100 pt-2.5 text-[11px] text-neutral-500 tabular-nums dark:border-neutral-700/70 dark:text-neutral-400">
                      <span>{proj.layers.length} layers</span>
                      <span aria-hidden="true">·</span>
                      <span>{featureCount} features</span>
                      <span aria-hidden="true">·</span>
                      <span>{proj.crs}</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-200 bg-neutral-50 px-5 py-3 dark:border-neutral-800 dark:bg-[#232327]">
          <div className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
            <FolderOpen className="h-4 w-4" />
            <span>Edits and new features save automatically to local browser storage.</span>
          </div>
          <button
            type="button"
            onClick={() => {
              onResetSamples();
              onClose();
            }}
            className="flex h-8 items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 text-xs font-medium text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:bg-[#2b2b30] dark:text-neutral-200 dark:hover:bg-neutral-700"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset Sample Data</span>
          </button>
        </div>
      </div>
    </div>
  );
};
