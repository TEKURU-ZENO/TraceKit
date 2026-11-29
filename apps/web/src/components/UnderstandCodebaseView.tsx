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
  ArrowUpRight,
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
      <div className="doppelrand-shell">
        <div className="doppelrand-core p-10 text-center text-[#a1a8b8] text-sm">
          Loading Hierarchical Whole-Codebase Understanding Dossier...
        </div>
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
    <div className="flex flex-wrap items-center gap-1.5 mt-4 pt-3 border-t border-white/[0.06]">
      <span className="text-[11px] text-[#a1a8b8] mr-1">
        Verified Source Evidence:
      </span>
      {files.map((fp) => (
        <button
          key={fp}
          onClick={() => void inspectFile(fp)}
          style={{ fontFamily: "var(--font-jetbrains), monospace" }}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] bg-white/[0.04] text-sky-300 border border-white/[0.08] hover:bg-sky-500/15 hover:border-sky-500/35 transition"
        >
          <FileCode className="w-3 h-3 stroke-[1.5]" />
          {fp}
        </button>
      ))}
    </div>
  );

  return (
    <div className="space-y-8">
      {/* Header Banner */}
      <div className="doppelrand-shell">
        <div className="doppelrand-core p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-2">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-[-0.025em] text-[#f4f5f8]">
              {understanding.metadata?.name} — Senior Engineer Onboarding
              Dossier
            </h1>
            <p className="text-xs sm:text-sm text-[#a1a8b8] max-w-[70ch]">
              Synthesized bottom-up from Level-1 File ASTs → Level-2 Module
              Clusters → Level-3 Subsystems → Level-4 Architectural Reasoning ·
              Engine:{" "}
              <span
                style={{ fontFamily: "var(--font-jetbrains), monospace" }}
                className="text-emerald-300"
              >
                {generated_by || "structural-synthesis-engine"}
              </span>
            </p>
          </div>

          <button
            onClick={() => setActiveTab("graph")}
            className="group inline-flex items-center gap-3 pl-5 pr-2 py-2 rounded-full bg-[#f4f5f8] text-[#050507] font-semibold text-xs transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:bg-white shrink-0"
          >
            <span>Explore in Architecture Graph</span>
            <span className="w-7 h-7 rounded-full bg-black/10 flex items-center justify-center transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
              <ArrowUpRight className="w-3.5 h-3.5 stroke-[1.75]" />
            </span>
          </button>
        </div>
      </div>

      {/* Onboarding Follow-up Prompt Bar */}
      <div className="doppelrand-shell">
        <div className="doppelrand-core p-5">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#f4f5f8] mb-3">
            <Sparkles className="w-3.5 h-3.5 text-emerald-400 stroke-[1.5]" />
            Ask an Onboarding or Architectural Question Against This Knowledge
            Base
          </div>
          <div className="flex flex-wrap gap-2">
            {ONBOARDING_QUICK_QUESTIONS.map((q) => (
              <button
                key={q}
                disabled={isAskingAi}
                onClick={() => void askQuestion(q)}
                className="text-left px-3.5 py-2 rounded-full text-xs bg-white/[0.03] hover:bg-white/[0.07] text-[#a1a8b8] hover:text-[#f4f5f8] border border-white/[0.07] hover:border-white/20 transition-all duration-300"
              >
                “{q}”
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Section Grid: Project Overview & Architecture Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Project Purpose & Scope */}
        <div className="doppelrand-shell">
          <div className="doppelrand-core p-6 sm:p-7 h-full flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-[#f4f5f8]">
                  Project Purpose & System Scope
                </h2>
                <BookOpen className="w-4 h-4 text-sky-400 stroke-[1.5]" />
              </div>
              <p className="text-sm text-[#f4f5f8] leading-relaxed">
                {project_overview.what_it_does}
              </p>
              <p className="text-xs text-[#a1a8b8] leading-relaxed">
                {project_overview.problem_it_solves}
              </p>
              <ul className="space-y-2 text-xs text-[#a1a8b8] pt-1">
                {project_overview.main_features.map((feat, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5 stroke-[1.5]" />
                    <span className="text-[#f4f5f8]/90">{feat}</span>
                  </li>
                ))}
              </ul>
            </div>
            {renderCitationBadges(project_overview.citations || [])}
          </div>
        </div>

        {/* System Architecture & Stack */}
        <div className="doppelrand-shell">
          <div className="doppelrand-core p-6 sm:p-7 h-full flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-[#f4f5f8]">
                  Architectural Pattern & Subsystem Topology
                </h2>
                <Layers className="w-4 h-4 text-emerald-400 stroke-[1.5]" />
              </div>
              <div className="inline-flex items-center px-3 py-1 rounded-full bg-white/[0.05] text-[#f4f5f8] border border-white/10 text-xs font-medium">
                {architecture_overview.architectural_pattern}
              </div>
              <p className="text-xs text-[#a1a8b8] leading-relaxed">
                {architecture_overview.frontend_backend_split}
              </p>
              <ul className="space-y-1.5 text-xs text-[#f4f5f8]/90">
                {architecture_overview.services_and_modules.map((s, i) => (
                  <li key={i}>• {s}</li>
                ))}
              </ul>
              <div className="flex flex-wrap gap-1.5 pt-2">
                {architecture_overview.tech_stack.map((tech) => (
                  <span
                    key={tech}
                    style={{ fontFamily: "var(--font-jetbrains), monospace" }}
                    className="px-2.5 py-1 text-[11px] rounded-full bg-white/[0.04] text-[#f4f5f8] border border-white/[0.08]"
                  >
                    {tech}
                  </span>
                ))}
              </div>
            </div>
            {renderCitationBadges(architecture_overview.citations || [])}
          </div>
        </div>
      </div>

      {/* Execution Flows & Request Lifecycle */}
      <div className="doppelrand-shell">
        <div className="doppelrand-core p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-[#f4f5f8]">
              Application Startup, Request Lifecycle & Execution Flows
            </h2>
            <Workflow className="w-5 h-5 text-emerald-400 stroke-[1.5]" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="p-4 rounded-2xl bg-white/[0.025] border border-white/[0.06] space-y-1.5">
              <h3 className="font-semibold text-emerald-300">
                Runtime Bootstrap
              </h3>
              <p className="text-[#a1a8b8] leading-relaxed">
                {how_it_works.application_startup}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-white/[0.025] border border-white/[0.06] space-y-1.5">
              <h3 className="font-semibold text-sky-300">Request Lifecycle</h3>
              <p className="text-[#a1a8b8] leading-relaxed">
                {how_it_works.request_lifecycle}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-white/[0.025] border border-white/[0.06] space-y-1.5">
              <h3 className="font-semibold text-[#f4f5f8]">
                Directed Dependency Flow
              </h3>
              <p className="text-[#a1a8b8] leading-relaxed">
                {how_it_works.data_flow}
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {how_it_works.user_journeys.map((flow, idx) => (
              <div
                key={idx}
                className="p-5 rounded-2xl bg-[#07090e] border border-white/[0.07] space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#f4f5f8]">
                    {flow.name}
                  </h3>
                  <button
                    onClick={() => void inspectFile(flow.entry_point)}
                    style={{ fontFamily: "var(--font-jetbrains), monospace" }}
                    className="text-xs text-emerald-300 hover:underline"
                  >
                    Entry Point: {flow.entry_point}
                  </button>
                </div>
                <div className="space-y-1.5 text-xs text-[#a1a8b8]">
                  {flow.steps.map((step, sIdx) => (
                    <div
                      key={sIdx}
                      className="py-1 px-3 rounded-lg bg-white/[0.02] border border-white/[0.04] text-[#f4f5f8]/90"
                    >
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
                      style={{ fontFamily: "var(--font-jetbrains), monospace" }}
                      className="px-2.5 py-1 rounded-full text-[11px] bg-white/[0.04] text-sky-300 border border-white/[0.07] hover:bg-sky-500/15"
                    >
                      {fp}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Synthesized Domain Modules Breakdown */}
      <div className="doppelrand-shell">
        <div className="doppelrand-core p-6 sm:p-8 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-[#f4f5f8]">
              Level-2 Domain Module Responsibilities & Boundaries
            </h2>
            <Boxes className="w-5 h-5 text-sky-400 stroke-[1.5]" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {module_breakdown.map((mod) => (
              <div
                key={mod.module_id}
                className="p-5 rounded-2xl bg-white/[0.02] border border-white/[0.07] flex flex-col justify-between gap-3"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-[#f4f5f8]">
                      {mod.name}
                    </h3>
                    <span
                      style={{ fontFamily: "var(--font-jetbrains), monospace" }}
                      className="text-[11px] px-2.5 py-0.5 rounded-full bg-white/[0.05] text-[#a1a8b8] tabular-nums"
                    >
                      {mod.file_count} files
                    </span>
                  </div>
                  <p className="text-xs text-[#a1a8b8] leading-relaxed">
                    {mod.responsibility}
                  </p>
                  <div className="text-[11px] text-[#a1a8b8]">
                    Imports:{" "}
                    <span className="text-[#f4f5f8]">
                      {mod.depends_on.join(", ") || "none"}
                    </span>{" "}
                    · Imported by:{" "}
                    <span className="text-[#f4f5f8]">
                      {mod.depended_on_by.join(", ") || "entry layer"}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5 pt-3 border-t border-white/[0.06]">
                  {mod.important_files.slice(0, 4).map((fp) => (
                    <button
                      key={fp}
                      onClick={() => void inspectFile(fp)}
                      style={{ fontFamily: "var(--font-jetbrains), monospace" }}
                      className="px-2 py-0.5 rounded-full text-[10px] bg-white/[0.04] text-sky-300 hover:bg-sky-500/20 truncate max-w-full"
                    >
                      {fp}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Developer Onboarding & Technical Assessment */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Developer Onboarding */}
        <div className="doppelrand-shell">
          <div className="doppelrand-core p-6 sm:p-7 h-full flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-[#f4f5f8]">
                  Developer Onboarding & Starting Points
                </h2>
                <Terminal className="w-4 h-4 text-emerald-400 stroke-[1.5]" />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {developer_onboarding.environment_variables.map((envVar) => (
                  <span
                    key={envVar}
                    style={{ fontFamily: "var(--font-jetbrains), monospace" }}
                    className="px-2.5 py-1 text-[11px] rounded-full bg-emerald-500/10 text-emerald-300 border border-emerald-500/25"
                  >
                    {envVar}
                  </span>
                ))}
              </div>

              <div className="space-y-2 pt-1">
                {developer_onboarding.where_to_start.map((item, i) => (
                  <div
                    key={i}
                    className="p-3 rounded-xl bg-white/[0.025] border border-white/[0.06] flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="text-[#a1a8b8]">{item.task}</span>
                    <button
                      onClick={() => void inspectFile(item.start_at)}
                      style={{ fontFamily: "var(--font-jetbrains), monospace" }}
                      className="text-sky-300 hover:underline shrink-0"
                    >
                      {item.start_at}
                    </button>
                  </div>
                ))}
              </div>
            </div>
            {renderCitationBadges(developer_onboarding.citations || [])}
          </div>
        </div>

        {/* Technical Assessment */}
        <div className="doppelrand-shell">
          <div className="doppelrand-core p-6 sm:p-7 h-full flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-[#f4f5f8]">
                  Structural Coupling Hotspots & Technical Assessment
                </h2>
                <ShieldAlert className="w-4 h-4 text-rose-400 stroke-[1.5]" />
              </div>

              <div className="space-y-2">
                {technical_assessment.high_coupling_hotspots.map((h) => (
                  <div
                    key={h.file_path}
                    className="p-3 rounded-xl bg-rose-500/[0.07] border border-rose-500/25 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <button
                        onClick={() => void inspectFile(h.file_path)}
                        style={{
                          fontFamily: "var(--font-jetbrains), monospace",
                        }}
                        className="font-semibold text-rose-200 hover:underline"
                      >
                        {h.file_path}
                      </button>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-200 font-bold">
                        {h.risk_level}
                      </span>
                    </div>
                    <p className="text-[#a1a8b8] mt-1 text-[11px]">
                      {h.reason}
                    </p>
                  </div>
                ))}
              </div>

              <ul className="space-y-1.5 text-xs text-[#a1a8b8] pt-1">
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
            {renderCitationBadges(technical_assessment.citations || [])}
          </div>
        </div>
      </div>
    </div>
  );
}
