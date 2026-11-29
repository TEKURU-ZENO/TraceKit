import type { RiskLevel } from "@tracekit/graph-engine";

export const RISK_BADGE_THEMES: Record<
  RiskLevel,
  { bg: string; text: string; border: string; label: string }
> = {
  CRITICAL: {
    bg: "bg-red-500/15",
    text: "text-red-400",
    border: "border-red-500/40",
    label: "Critical Coupling",
  },
  HIGH: {
    bg: "bg-amber-500/15",
    text: "text-amber-300",
    border: "border-amber-500/40",
    label: "High Impact",
  },
  MEDIUM: {
    bg: "bg-sky-500/15",
    text: "text-sky-300",
    border: "border-sky-500/40",
    label: "Moderate Impact",
  },
  LOW: {
    bg: "bg-emerald-500/15",
    text: "text-emerald-300",
    border: "border-emerald-500/40",
    label: "Low / Leaf Node",
  },
};

export const ROLE_COLOR_MAP: Record<string, string> = {
  entry_point: "#10b981", // Emerald
  controller: "#3b82f6", // Blue
  router: "#60a5fa", // Light Blue
  service: "#8b5cf6", // Violet
  middleware: "#f59e0b", // Amber
  repository: "#ec4899", // Pink
  model: "#14b8a6", // Teal
  config: "#64748b", // Slate
  utility: "#06b6d4", // Cyan
  component: "#a855f7", // Purple
  module: "#6366f1", // Indigo
  documentation: "#94a3b8",
  test: "#475569",
};
