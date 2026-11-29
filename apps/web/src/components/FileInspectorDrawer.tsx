"use client";

import React from "react";
import { X, FileCode, ArrowDownLeft, ArrowUpRight, Package } from "lucide-react";
import { usePlatformStore } from "@/store/platform-store";

export function FileInspectorDrawer() {
  const { inspectedFile, inspectFile, selectNode, setActiveTab } =
    usePlatformStore();

  if (!inspectedFile) return null;

  const { file_summary, source_preview } = inspectedFile;
  const lines = source_preview.split(/\r?\n/);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex justify-end">
      <div className="w-full max-w-2xl bg-[#0a1220] border-l border-slate-800 h-full flex flex-col shadow-2xl">
        {/* Header */}
        <div className="p-4 border-b border-slate-800 flex items-center justify-between gap-2 bg-[#0d1729]">
          <div className="flex items-center gap-2 min-w-0">
            <FileCode className="w-4 h-4 text-sky-400 shrink-0" />
            <h3 className="text-sm font-mono font-bold text-white truncate">
              {file_summary.file_path}
            </h3>
            <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-300">
              Level-1 File Intelligence
            </span>
          </div>
          <button
            onClick={() => void inspectFile(null)}
            className="p-1.5 rounded-lg bg-slate-900 text-slate-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Metadata & Relationships */}
        <div className="p-4 space-y-4 overflow-y-auto flex-1">
          <div className="p-3 rounded-lg bg-slate-900/90 border border-slate-800 text-xs text-slate-200 leading-relaxed">
            {file_summary.summary}
          </div>

          <div className="grid grid-cols-3 gap-2 text-xs">
            <div className="p-2.5 rounded bg-slate-900/60 border border-slate-800">
              <div className="text-slate-400">Module / Subsystem</div>
              <div className="font-semibold text-white mt-0.5">
                {file_summary.module_id} / {file_summary.subsystem_id}
              </div>
            </div>
            <div className="p-2.5 rounded bg-slate-900/60 border border-slate-800">
              <div className="text-slate-400">Architectural Role</div>
              <div className="font-semibold text-sky-300 mt-0.5">
                {file_summary.role}
              </div>
            </div>
            <div className="p-2.5 rounded bg-slate-900/60 border border-slate-800">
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
            <pre className="p-3 rounded-lg bg-[#050911] border border-slate-800 text-xs font-mono text-slate-200 overflow-x-auto leading-relaxed">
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
