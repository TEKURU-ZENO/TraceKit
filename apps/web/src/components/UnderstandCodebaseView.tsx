"use client";

import React from "react";
import {
  BookOpen,
  Layers,
  Workflow,
  Boxes,
  Terminal,
  ShieldAlert,
  FileCode,
  Sparkles,
  ArrowRight,
  CheckCircle2,
} from "lucide-react";
import { usePlatformStore } from "@/store/platform-store";

const ONBOARDING_QUICK_QUESTIONS = [
  "Walk me through the complete authentication architecture and session flow.",
  "If I modify the authentication service auth.service.ts, what should I inspect before merging?",
  "How are customer orders created, charged via the payment gateway, and confirmed?",
  "Where is the PostgreSQL database connection pool initialized?",
  "How does the Python fraud risk scorer evaluate order velocity features?",
];

export function UnderstandCodebaseView() {
  const {
    understanding,
    inspectFile,
    selectNode,
    setActiveTab,
    askQuestion,
    isAskingAi,
  } = usePlatformStore();

  if (!understanding?.architecture_summary?.sections) {
    return (
      <div className="p-8 rounded-xl border border-slate-800 bg-[#0a1220] text-center text-slate-400 text-sm">
        Loading Hierarchical Whole-Codebase Understanding Dossier...
      </div>
    );
  }

  const { sections, generated_by } = understanding.architecture_summary;
  const {
    project_overview,
    architecture_overview,
    how_it_works,
    module_breakdown,
    developer_onboarding,
    technical_assessment,
  } = sections;

  const renderCitationBadges = (files: string[]) => (
    <div className="flex flex-wrap items-center gap-1.5 mt-3 pt-2.5 border-t border-slate-800/80">
      <span className="text-[11px] text-slate-400 mr-1">
        Verified Source Evidence:
      </span>
      {files.map((fp) => (
        <button
          key={fp}
          onClick={() => void inspectFile(fp)}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono bg-sky-500/10 text-sky-300 border border-sky-500/25 hover:bg-sky-500/20 transition"
        >
          <FileCode className="w-3 h-3" />
          {fp}
        </button>
      ))}
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-xl border border-sky-500/30 bg-gradient-to-r from-[#0c192e] via-[#0a1324] to-[#0f172a] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-sky-400">
            <BookOpen className="w-4 h-4" />
            Whole-Codebase Understanding Engine (4-Level Hierarchical Synthesis)
          </div>
          <h2 className="text-xl font-bold text-white mt-1">
            {understanding.metadata?.name} — Senior Engineer Onboarding Dossier
          </h2>
          <p className="text-xs text-slate-300 mt-1">
            Synthesized from Level-1 File ASTs → Level-2 Module Clusters →
            Level-3 Subsystems → Level-4 Architectural Reasoning · Engine:{" "}
            <span className="font-mono text-sky-300">
              {generated_by || "structural-synthesis-engine"}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setActiveTab("graph")}
            className="px-3.5 py-2 rounded-lg text-xs font-medium bg-sky-500 text-slate-950 font-semibold hover:bg-sky-400 transition flex items-center gap-1.5"
          >
            Explore in Architecture Graph
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Onboarding Follow-up Prompt Bar */}
      <div className="rounded-xl border border-slate-800 bg-[#0a1220] p-4">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-300 mb-2.5">
          <Sparkles className="w-3.5 h-3.5 text-sky-400" />
          Ask an Onboarding or Architectural Question Against This Knowledge Base
        </div>
        <div className="flex flex-wrap gap-2">
          {ONBOARDING_QUICK_QUESTIONS.map((q) => (
            <button
              key={q}
              disabled={isAskingAi}
              onClick={() => void askQuestion(q)}
              className="text-left px-3 py-1.5 rounded-lg text-xs bg-slate-900/90 hover:bg-sky-500/15 text-slate-300 hover:text-sky-200 border border-slate-800 hover:border-sky-500/40 transition"
            >
              “{q}”
            </button>
          ))}
        </div>
      </div>

      {/* 6-Section Dossier Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* 01 — Project Overview */}
        <div className="rounded-xl border border-slate-800 bg-[#0a1220] p-5 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sky-400 font-semibold text-sm">
              <BookOpen className="w-4 h-4" />
              {project_overview.title}
            </div>
            <div>
              <div className="text-xs font-semibold text-slate-400 uppercase">
                What the Application Does
              </div>
              <p className="text-sm text-slate-200 mt-1 leading-relaxed">
                {project_overview.what_it_does}
              </p>
            </div>
            <div>
              <div className="text-xs font-semibold text-slate-400 uppercase">
                Problem It Solves
              </div>
              <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                {project_overview.problem_it_solves}
              </p>
            </div>
            <div>
              <div className="text-xs font-semibold text-slate-400 uppercase mb-1">
                Core Capabilities
              </div>
              <ul className="space-y-1 text-xs text-slate-300">
                {project_overview.main_features.map((feat, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          {renderCitationBadges(project_overview.citations || [])}
        </div>

        {/* 02 — Architecture Overview */}
        <div className="rounded-xl border border-slate-800 bg-[#0a1220] p-5 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-violet-400 font-semibold text-sm">
              <Layers className="w-4 h-4" />
              {architecture_overview.title}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs px-2.5 py-1 rounded-md bg-violet-500/15 text-violet-300 border border-violet-500/30 font-medium">
                Pattern: {architecture_overview.architectural_pattern}
              </span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              {architecture_overview.frontend_backend_split}
            </p>
            <div>
              <div className="text-xs font-semibold text-slate-400 uppercase mb-1">
                Subsystems & Service Layers
              </div>
              <ul className="space-y-1 text-xs text-slate-300">
                {architecture_overview.services_and_modules.map((s, i) => (
                  <li key={i} className="text-slate-300">
                    • {s}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <div className="text-xs font-semibold text-slate-400 uppercase mb-1.5">
                Detected Technology Stack
              </div>
              <div className="flex flex-wrap gap-1.5">
                {architecture_overview.tech_stack.map((tech) => (
                  <span
                    key={tech}
                    className="px-2 py-0.5 text-[11px] rounded bg-slate-900 text-slate-200 border border-slate-700"
                  >
                    {tech}
                  </span>
                ))}
              </div>
            </div>
          </div>
          {renderCitationBadges(architecture_overview.citations || [])}
        </div>
      </div>

      {/* 03 — How the Application Works (Execution Flows & User Journeys) */}
      <div className="rounded-xl border border-slate-800 bg-[#0a1220] p-5 space-y-4">
        <div className="flex items-center gap-2 text-emerald-400 font-semibold text-sm">
          <Workflow className="w-4 h-4" />
          {how_it_works.title}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-3 rounded-lg bg-slate-900/70 border border-slate-800">
            <div className="font-semibold text-emerald-300 mb-1">
              Application Startup
            </div>
            <p className="text-slate-300 leading-relaxed">
              {how_it_works.application_startup}
            </p>
          </div>
          <div className="p-3 rounded-lg bg-slate-900/70 border border-slate-800">
            <div className="font-semibold text-sky-300 mb-1">
              Request Lifecycle
            </div>
            <p className="text-slate-300 leading-relaxed">
              {how_it_works.request_lifecycle}
            </p>
          </div>
          <div className="p-3 rounded-lg bg-slate-900/70 border border-slate-800">
            <div className="font-semibold text-violet-300 mb-1">
              Structural Data Flow
            </div>
            <p className="text-slate-300 leading-relaxed">
              {how_it_works.data_flow}
            </p>
          </div>
        </div>

        <div className="space-y-3">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Traced End-to-End Execution Flows from Entry Points
          </div>
          {how_it_works.user_journeys.map((flow, idx) => (
            <div
              key={idx}
              className="p-3.5 rounded-lg bg-slate-900/90 border border-slate-800 space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-white">
                  {flow.name}
                </span>
                <button
                  onClick={() => void inspectFile(flow.entry_point)}
                  className="text-[11px] font-mono text-emerald-300 hover:underline"
                >
                  Entry: {flow.entry_point}
                </button>
              </div>
              <div className="space-y-1 text-xs text-slate-300">
                {flow.steps.map((step, sIdx) => (
                  <div key={sIdx} className="pl-2 border-l-2 border-slate-700">
                    {step}
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {flow.involved_files.map((fp) => (
                  <button
                    key={fp}
                    onClick={() => {
                      void selectNode(fp, true);
                      void inspectFile(fp);
                    }}
                    className="px-2 py-0.5 rounded text-[11px] font-mono bg-slate-800 text-sky-300 hover:bg-sky-500/20"
                  >
                    {fp}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 04 — Module Breakdown */}
      <div className="rounded-xl border border-slate-800 bg-[#0a1220] p-5 space-y-4">
        <div className="flex items-center gap-2 text-amber-400 font-semibold text-sm">
          <Boxes className="w-4 h-4" />
          04 — Module Breakdown (Level-2 Synthesized Domain Modules)
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {module_breakdown.map((mod) => (
            <div
              key={mod.module_id}
              className="p-3.5 rounded-lg bg-slate-900/80 border border-slate-800 flex flex-col justify-between gap-2"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-white">
                    {mod.name}
                  </span>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-mono">
                    {mod.file_count} files
                  </span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {mod.responsibility}
                </p>
                <div className="text-[11px] text-slate-400">
                  Depends on:{" "}
                  <span className="text-slate-200">
                    {mod.depends_on.join(", ") || "none"}
                  </span>{" "}
                  · Used by:{" "}
                  <span className="text-slate-200">
                    {mod.depended_on_by.join(", ") || "entry layer"}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap gap-1 pt-2 border-t border-slate-800/80">
                {mod.important_files.slice(0, 4).map((fp) => (
                  <button
                    key={fp}
                    onClick={() => void inspectFile(fp)}
                    className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-sky-500/10 text-sky-300 hover:bg-sky-500/20 truncate max-w-full"
                  >
                    {fp}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 05 — Developer Onboarding & 06 — Technical Assessment */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* 05 — Developer Onboarding */}
        <div className="rounded-xl border border-slate-800 bg-[#0a1220] p-5 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-cyan-400 font-semibold text-sm">
              <Terminal className="w-4 h-4" />
              {developer_onboarding.title}
            </div>

            <div>
              <div className="text-xs font-semibold text-slate-400 uppercase mb-1">
                Environment Variables Detected
              </div>
              <div className="flex flex-wrap gap-1.5">
                {developer_onboarding.environment_variables.map((envVar) => (
                  <span
                    key={envVar}
                    className="px-2 py-0.5 text-[11px] font-mono rounded bg-cyan-500/10 text-cyan-300 border border-cyan-500/25"
                  >
                    {envVar}
                  </span>
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold text-slate-400 uppercase mb-1">
                Where to Start Making Changes
              </div>
              <div className="space-y-1.5">
                {developer_onboarding.where_to_start.map((item, i) => (
                  <div
                    key={i}
                    className="p-2 rounded bg-slate-900/90 border border-slate-800 flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="text-slate-300">{item.task}</span>
                    <button
                      onClick={() => void inspectFile(item.start_at)}
                      className="font-mono text-sky-300 hover:underline shrink-0"
                    >
                      {item.start_at}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
          {renderCitationBadges(developer_onboarding.citations || [])}
        </div>

        {/* 06 — Technical Assessment */}
        <div className="rounded-xl border border-slate-800 bg-[#0a1220] p-5 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-rose-400 font-semibold text-sm">
              <ShieldAlert className="w-4 h-4" />
              {technical_assessment.title}
            </div>

            <div>
              <div className="text-xs font-semibold text-slate-400 uppercase mb-1">
                High-Coupling Structural Hotspots
              </div>
              <div className="space-y-1.5">
                {technical_assessment.high_coupling_hotspots.map((h) => (
                  <div
                    key={h.file_path}
                    className="p-2.5 rounded bg-rose-500/10 border border-rose-500/25 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <button
                        onClick={() => void inspectFile(h.file_path)}
                        className="font-mono font-semibold text-rose-200 hover:underline"
                      >
                        {h.file_path}
                      </button>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 font-bold">
                        {h.risk_level}
                      </span>
                    </div>
                    <p className="text-slate-300 mt-1 text-[11px]">{h.reason}</p>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold text-slate-400 uppercase mb-1">
                Documentation & Investigation Notes
              </div>
              <ul className="space-y-1 text-xs text-slate-300">
                {technical_assessment.missing_documentation.map((note, i) => (
                  <li key={i}>• {note}</li>
                ))}
                {technical_assessment.investigation_areas.map((area, i) => (
                  <li key={`inv_${i}`} className="text-amber-200/90">
                    • {area}
                  </li>
                ))}
              </ul>
            </div>
          </div>
          {renderCitationBadges(technical_assessment.citations || [])}
        </div>
      </div>
    </div>
  );
}
