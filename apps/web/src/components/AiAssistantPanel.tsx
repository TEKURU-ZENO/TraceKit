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
    <section
      aria-label="Hybrid GraphRAG AI Assistant"
      className="doppelrand-shell"
    >
      <div className="doppelrand-core p-6 sm:p-7 flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-4">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-4 h-4 text-emerald-400 stroke-[1.5]" />
            <h2 className="text-base font-bold text-[#f4f5f8]">
              Hybrid GraphRAG & Whole-Codebase AI Assistant
            </h2>
            {selectedNodeId && (
              <span
                style={{ fontFamily: "var(--font-jetbrains), monospace" }}
                className="text-[11px] px-2.5 py-0.5 rounded-full bg-white/[0.05] text-sky-300 border border-white/10"
              >
                Context Node: {selectedNodeId}
              </span>
            )}
          </div>
          <span className="text-xs text-[#a1a8b8]">
            Separates Confirmed AST/Code Facts from Inferred Conclusions
          </span>
        </div>

        {/* Input Bar */}
        <form
          onSubmit={handleSubmit}
          className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
        >
          <input
            type="text"
            value={questionInput}
            onChange={(e) => setQuestionInput(e.target.value)}
            aria-label="Ask a question about the repository"
            placeholder="Ask about architecture, authentication flow, or change impact (e.g., 'If I modify auth.service.ts, what should I inspect before merging?')..."
            className="flex-1 px-4 py-3 text-xs rounded-full bg-white/[0.03] border border-white/[0.08] text-[#f4f5f8] placeholder:text-[#646d82] focus:outline-none focus:border-sky-400"
          />
          <button
            type="submit"
            disabled={isAskingAi || !questionInput.trim()}
            className="group inline-flex items-center justify-center gap-2.5 pl-5 pr-2 py-2 rounded-full bg-[#f4f5f8] text-[#050507] font-semibold text-xs hover:bg-white disabled:opacity-50 transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] shrink-0"
          >
            <span>
              {isAskingAi ? "Retrieving & Reasoning..." : "Ask Codebase"}
            </span>
            <span className="w-7 h-7 rounded-full bg-black/10 flex items-center justify-center">
              <Send className="w-3.5 h-3.5 stroke-[1.75]" />
            </span>
          </button>
        </form>

        {/* Answer Stream */}
        {chatHistory.length > 0 && (
          <div className="space-y-4 max-h-[540px] overflow-y-auto pr-1">
            {chatHistory.map((turn) => (
              <div
                key={turn.id}
                className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-bold text-sky-300">
                    Q: “{turn.question}”
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-[#a1a8b8] tabular-nums">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3 stroke-[1.5]" />
                      Retrieval: {turn.retrieval_latency_ms}ms · Reasoning:{" "}
                      {turn.generation_latency_ms}ms
                    </span>
                    <span
                      style={{ fontFamily: "var(--font-jetbrains), monospace" }}
                      className="px-2 py-0.5 rounded-full bg-white/[0.05] text-[#f4f5f8]"
                    >
                      {turn.provider_used}
                    </span>
                  </div>
                </div>

                <div className="text-xs text-[#f4f5f8] whitespace-pre-line leading-relaxed bg-[#06080d] p-4 rounded-xl border border-white/[0.06]">
                  {turn.answer}
                </div>

                {/* Explicit Fact vs Inference Split */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-xl bg-emerald-500/[0.06] border border-emerald-500/20">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300 mb-2">
                      <CheckCircle2 className="w-3.5 h-3.5 stroke-[1.5]" />
                      Confirmed Structural & Source Facts
                    </div>
                    <ul className="space-y-1 text-[11px] text-[#f4f5f8]/90">
                      {turn.confirmed_facts.map((fact, idx) => (
                        <li key={idx}>• {fact}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="p-3.5 rounded-xl bg-amber-500/[0.06] border border-amber-500/20">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300 mb-2">
                      <Lightbulb className="w-3.5 h-3.5 stroke-[1.5]" />
                      Inferred Architectural Conclusions
                    </div>
                    <ul className="space-y-1 text-[11px] text-[#f4f5f8]/90">
                      {turn.inferred_conclusions.map((inf, idx) => (
                        <li key={idx}>• {inf}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Citations & Graph Highlight Actions */}
                {turn.citations.length > 0 && (
                  <div className="pt-3 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] text-[#a1a8b8]">
                        Citations:
                      </span>
                      {turn.citations.map((cit, cIdx) => (
                        <button
                          key={cIdx}
                          onClick={() => void inspectFile(cit.file_path)}
                          style={{
                            fontFamily: "var(--font-jetbrains), monospace",
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] bg-white/[0.05] text-sky-300 border border-white/10 hover:bg-sky-500/20 transition"
                        >
                          <FileCode className="w-3 h-3 stroke-[1.5]" />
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
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-medium bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25"
                      >
                        <Network className="w-3 h-3 stroke-[1.5]" />
                        View {turn.highlight_node_ids.length} Highlighted Nodes
                        in Graph
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
