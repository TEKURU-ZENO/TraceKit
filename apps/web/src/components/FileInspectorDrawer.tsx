"use client";

import React, { useEffect, useRef } from "react";
import { X, FileCode, ArrowDownLeft, ArrowUpRight, Package } from "lucide-react";
import { usePlatformStore } from "@/store/platform-store";

export function FileInspectorDrawer() {
  const { inspectedFile, inspectFile, selectNode, setActiveTab } =
    usePlatformStore();
  const drawerRef = useRef<HTMLDivElement | null>(null);
  const isOpen = Boolean(inspectedFile);

  useEffect(() => {
    if (!isOpen) return;

    const previouslyFocused = document.activeElement as HTMLElement | null;
    const drawer = drawerRef.current;
    drawer?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        void inspectFile(null);
        return;
      }

      if (event.key !== "Tab" || !drawer) return;
      const focusable = Array.from(
        drawer.querySelectorAll<HTMLElement>(
          'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'
        )
      );
      if (focusable.length === 0) {
        event.preventDefault();
        drawer.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      previouslyFocused?.focus();
    };
  }, [isOpen, inspectFile]);

  if (!inspectedFile) return null;

  const { file_summary, source_preview } = inspectedFile;
  const lines = source_preview.split(/\r?\n/);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) void inspectFile(null);
      }}
    >
      <div
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="file-inspector-title"
        tabIndex={-1}
        className="flex h-full w-full max-w-2xl flex-col border-l border-white/[0.1] bg-[#0e1017] shadow-2xl outline-none"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] bg-[#11141c] p-4">
          <div className="flex items-center gap-2 min-w-0">
            <FileCode className="w-4 h-4 text-sky-400 shrink-0" />
            <h3
              id="file-inspector-title"
              className="truncate font-mono text-sm font-bold text-white"
            >
              {file_summary.file_path}
            </h3>
            <span className="hidden rounded bg-white/[0.06] px-2 py-1 text-[10px] text-slate-300 sm:inline-flex">
              Level-1 File Intelligence
            </span>
          </div>
          <button
            onClick={() => void inspectFile(null)}
            aria-label="Close file inspector"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.04] text-slate-300 transition-colors hover:bg-white/[0.08] hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Metadata & Relationships */}
        <div className="p-4 space-y-4 overflow-y-auto flex-1">
          <div className="p-4 rounded-lg bg-white/[0.025] border border-white/[0.08] text-sm text-slate-200 leading-relaxed">
            {file_summary.summary}
          </div>

          <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-3">
            <div className="p-3 rounded-lg bg-white/[0.025] border border-white/[0.08]">
              <div className="text-slate-400">Module / Subsystem</div>
              <div className="font-semibold text-white mt-0.5">
                {file_summary.module_id} / {file_summary.subsystem_id}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-white/[0.025] border border-white/[0.08]">
              <div className="text-slate-400">Architectural Role</div>
              <div className="font-semibold text-sky-300 mt-0.5">
                {file_summary.role}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-white/[0.025] border border-white/[0.08]">
              <div className="text-slate-400">Coupling Risk</div>
              <div className="font-semibold text-amber-300 mt-0.5">
                {file_summary.risk_level} ({file_summary.in_degree} callers)
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-lg bg-slate-900/60 border border-slate-800">
              <div className="flex items-center gap-1.5 font-semibold text-slate-300 mb-1.5">
                <ArrowUpRight className="w-3.5 h-3.5 text-sky-400" />
                Imports From ({file_summary.internal_dependencies.length})
              </div>
              <div className="space-y-1">
                {file_summary.internal_dependencies.length === 0 ? (
                  <span className="text-slate-500">None</span>
                ) : (
                  file_summary.internal_dependencies.map((dep) => (
                    <button
                      key={dep}
                      onClick={() => void inspectFile(dep)}
                      className="block font-mono text-sky-300 hover:underline truncate"
                    >
                      {dep}
                    </button>
                  ))
                )}
              </div>
            </div>

            <div className="p-3 rounded-lg bg-slate-900/60 border border-slate-800">
              <div className="flex items-center gap-1.5 font-semibold text-slate-300 mb-1.5">
                <ArrowDownLeft className="w-3.5 h-3.5 text-rose-400" />
                Depended On By ({file_summary.dependents.length})
              </div>
              <div className="space-y-1">
                {file_summary.dependents.length === 0 ? (
                  <span className="text-slate-500">None (Top-level / Leaf)</span>
                ) : (
                  file_summary.dependents.map((caller) => (
                    <button
                      key={caller}
                      onClick={() => void inspectFile(caller)}
                      className="block font-mono text-rose-300 hover:underline truncate"
                    >
                      {caller}
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Source Code with Line Numbers */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Sanitized Source Code ({lines.length} lines)
              </span>
              <button
                onClick={() => {
                  void selectNode(file_summary.file_path, true);
                  void inspectFile(null);
                  setActiveTab("graph");
                }}
                className="text-xs text-sky-400 hover:underline"
              >
                Open in Change-Impact Graph →
              </button>
            </div>
            <pre className="overflow-x-auto rounded-lg border border-white/[0.08] bg-[#080a0f] p-4 text-xs font-mono leading-relaxed text-slate-200">
              {lines.map((line, i) => (
                <div key={i} className="flex">
                  <span className="w-9 text-slate-600 select-none text-right pr-3 shrink-0">
                    {i + 1}
                  </span>
                  <span className="whitespace-pre">{line}</span>
                </div>
              ))}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
