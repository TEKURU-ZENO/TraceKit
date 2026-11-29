"use client";

import React, { useState } from "react";
import {
  Send,
  Sparkles,
  CheckCircle2,
  Lightbulb,
  FileCode,
  Network,
  Clock,
} from "lucide-react";
import { usePlatformStore } from "@/store/platform-store";

export function AiAssistantPanel() {
  const {
    chatHistory,
    selectedNodeId,
    isAskingAi,
    askQuestion,
    inspectFile,
    selectNode,
    setActiveTab,
  } = usePlatformStore();

  const [questionInput, setQuestionInput] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!questionInput.trim() || isAskingAi) return;
    const q = questionInput;
    setQuestionInput("");
    await askQuestion(q);
  };

  return (
    <div className="rounded-xl border border-slate-800 bg-[#0a1220] p-4 flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-3">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-sky-400" />
          <h3 className="text-sm font-semibold text-white">
            Hybrid GraphRAG + Whole-Codebase AI Assistant
          </h3>
          {selectedNodeId && (
            <span className="text-[11px] px-2 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-500/30 font-mono">
              Context Node: {selectedNodeId}
            </span>
          )}
        </div>
        <span className="text-[11px] text-slate-400">
          Separates Confirmed AST/Code Facts from Inferred Conclusions
        </span>
      </div>

      {/* Input Bar */}
      <form onSubmit={handleSubmit} className="flex items-center gap-2">
        <input
          type="text"
          value={questionInput}
          onChange={(e) => setQuestionInput(e.target.value)}
          placeholder="Ask about architecture, authentication flow, or change impact (e.g., 'If I modify auth.service.ts, what should I inspect before merging?')..."
          className="flex-1 px-3.5 py-2.5 text-xs rounded-lg bg-slate-900 border border-slate-700/80 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
        />
        <button
          type="submit"
          disabled={isAskingAi || !questionInput.trim()}
          className="px-4 py-2.5 rounded-lg text-xs font-semibold bg-sky-500 text-slate-950 hover:bg-sky-400 disabled:opacity-50 transition flex items-center gap-1.5 shrink-0"
        >
          <Send className="w-3.5 h-3.5" />
          {isAskingAi ? "Retrieving & Reasoning..." : "Ask Codebase"}
        </button>
      </form>

      {/* Answer Stream */}
      {chatHistory.length > 0 && (
        <div className="space-y-4 max-h-[520px] overflow-y-auto pr-1">
          {chatHistory.map((turn) => (
            <div
              key={turn.id}
              className="rounded-lg border border-slate-800 bg-slate-900/70 p-4 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-semibold text-sky-300">
                  Q: “{turn.question}”
                </div>
                <div className="flex items-center gap-2 text-[10px] text-slate-400">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    Retrieval: {turn.retrieval_latency_ms}ms · Reasoning:{" "}
                    {turn.generation_latency_ms}ms
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 font-mono">
                    {turn.provider_used}
                  </span>
                </div>
              </div>

              <div className="text-xs text-slate-200 whitespace-pre-line leading-relaxed bg-[#070d19] p-3.5 rounded-lg border border-slate-800/90">
                {turn.answer}
              </div>

              {/* Explicit Fact vs Inference Split */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="p-3 rounded-lg bg-emerald-500/5 border border-emerald-500/20">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-300 mb-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Confirmed Structural & Source Facts
                  </div>
                  <ul className="space-y-1 text-[11px] text-slate-300">
                    {turn.confirmed_facts.map((fact, idx) => (
                      <li key={idx}>• {fact}</li>
                    ))}
                  </ul>
                </div>

                <div className="p-3 rounded-lg bg-amber-500/5 border border-amber-500/20">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-300 mb-1.5">
                    <Lightbulb className="w-3.5 h-3.5" />
                    Inferred Architectural Conclusions
                  </div>
                  <ul className="space-y-1 text-[11px] text-slate-300">
                    {turn.inferred_conclusions.map((inf, idx) => (
                      <li key={idx}>• {inf}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Citations & Graph Highlight Actions */}
              {turn.citations.length > 0 && (
                <div className="pt-2 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-slate-400">
                      Citations:
                    </span>
                    {turn.citations.map((cit, cIdx) => (
                      <button
                        key={cIdx}
                        onClick={() => void inspectFile(cit.file_path)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono bg-sky-500/15 text-sky-300 border border-sky-500/30 hover:bg-sky-500/25 transition"
                      >
                        <FileCode className="w-3 h-3" />
                        {cit.file_path}#L{cit.start_line}-L{cit.end_line}
                      </button>
                    ))}
                  </div>

                  {turn.highlight_node_ids.length > 0 && (
                    <button
                      onClick={() => {
                        void selectNode(turn.highlight_node_ids[0], true);
                        setActiveTab("graph");
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-medium bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25"
                    >
                      <Network className="w-3 h-3" />
                      View {turn.highlight_node_ids.length} Highlighted Nodes in
                      Graph
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
