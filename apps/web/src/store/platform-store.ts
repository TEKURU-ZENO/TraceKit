import { create } from "zustand";
import { PLATFORM_CONFIG } from "@tracekit/config";
import type {
  DependencyGraph,
  ChangeImpactResult,
  GraphNode,
} from "@tracekit/graph-engine";

export type PlatformTab =
  | "home"
  | "understand"
  | "graph"
  | "dashboard"
  | "benchmarks";

export interface RepositoryMetadata {
  analysis_id: string;
  repo_id: string;
  name: string;
  source_type: string;
  source_url_or_path: string;
  branch: string;
  commit_sha: string;
  analyzed_at: string;
  status: string;
  stats: {
    total_files: number;
    total_lines: number;
    total_modules: number;
    total_subsystems: number;
    total_edges: number;
    total_chunks: number;
    languages: Record<
      string,
      { files: number; lines: number; percentage: number }
    >;
    parse_coverage_pct: number;
    duration_ms: number;
  };
}

export interface CitationRecord {
  file_path: string;
  start_line: number;
  end_line: number;
  symbol: string;
  module_id: string;
  snippet: string;
  relevance_score: number;
}

export interface ChatTurn {
  id: string;
  question: string;
  answer: string;
  confirmed_facts: string[];
  inferred_conclusions: string[];
  citations: CitationRecord[];
  highlight_node_ids: string[];
  is_unanswerable?: boolean;
  provider_used?: string;
  retrieval_latency_ms?: number;
  generation_latency_ms?: number;
}

export interface UnderstandingPayload {
  analysis_id: string;
  metadata: RepositoryMetadata;
  architecture_summary: {
    generated_by?: string;
    sections: {
      project_overview: {
        title: string;
        what_it_does: string;
        problem_it_solves: string;
        intended_users: string[];
        main_features: string[];
        citations: string[];
      };
      architecture_overview: {
        title: string;
        architectural_pattern: string;
        frontend_backend_split: string;
        services_and_modules: string[];
        database_and_integrations: string[];
        tech_stack: string[];
        citations: string[];
      };
      how_it_works: {
        title: string;
        application_startup: string;
        user_journeys: Array<{
          name: string;
          entry_point: string;
          steps: string[];
          involved_files: string[];
        }>;
        request_lifecycle: string;
        data_flow: string;
        citations: string[];
      };
      module_breakdown: Array<{
        module_id: string;
        name: string;
        subsystem_id: string;
        path_prefix: string;
        file_count: number;
        important_files: string[];
        exported_symbols: string[];
        roles_present: string[];
        depends_on: string[];
        depended_on_by: string[];
        responsibility: string;
        internal_relationships: string;
      }>;
      developer_onboarding: {
        title: string;
        install_and_run: string[];
        environment_variables: string[];
        important_commands: string[];
        where_to_start: Array<{ task: string; start_at: string }>;
        citations: string[];
      };
      technical_assessment: {
        title: string;
        architectural_observations: string[];
        high_coupling_hotspots: Array<{
          file_path: string;
          in_degree: number;
          transitive_dependents: number;
          risk_level: string;
          reason: string;
        }>;
        complex_modules: string[];
        missing_documentation: string[];
        investigation_areas: string[];
        citations: string[];
      };
    };
  };
  module_summaries: unknown[];
  subsystem_summaries: Array<{
    subsystem_id: string;
    name: string;
    modules: string[];
    file_count: number;
    key_files: string[];
    summary: string;
  }>;
  execution_flows: Array<{
    flow_id: string;
    name: string;
    entry_point: string;
    steps: string[];
    involved_files: string[];
  }>;
  entry_points: Array<{
    file_path: string;
    module_id: string;
    role: string;
    reason: string;
    exports: string[];
  }>;
  project_overview_md: string;
}

export interface FileInspectorPayload {
  file_summary: {
    file_path: string;
    language: string;
    lines_of_code: number;
    module_id: string;
    subsystem_id: string;
    role: string;
    is_entry_point: boolean;
    entry_point_reason?: string;
    exports: string[];
    internal_dependencies: string[];
    external_packages: string[];
    dependents: string[];
    in_degree: number;
    out_degree: number;
    risk_level: string;
    summary: string;
  };
  source_preview: string;
}

interface PlatformState {
  activeTab: PlatformTab;
  activeAnalysisId: string;
  repositories: RepositoryMetadata[];
  understanding: UnderstandingPayload | null;
  graph: DependencyGraph | null;
  topCentralNodes: GraphNode[];
  selectedNodeId: string | null;
  focusMode: boolean;
  impactMode: boolean;
  impactResult: ChangeImpactResult | null;
  aiHighlightedNodeIds: string[];
  inspectedFile: FileInspectorPayload | null;
  chatHistory: ChatTurn[];
  benchmarkReport: Record<string, unknown> | null;
  isLoading: boolean;
  isAnalyzingRepo: boolean;
  isAskingAi: boolean;
  isRunningBenchmarks: boolean;
  error: string | null;

  setActiveTab: (tab: PlatformTab) => void;
  loadInitialPlatformData: (analysisId?: string) => Promise<void>;
  analyzeRepository: (payload: {
    source_type: "github" | "local" | "demo";
    url?: string;
    local_path?: string;
    branch?: string;
  }) => Promise<void>;
  selectNode: (nodeId: string | null, triggerImpact?: boolean) => Promise<void>;
  setFocusMode: (enabled: boolean) => void;
  setImpactMode: (enabled: boolean) => Promise<void>;
  inspectFile: (filePath: string | null) => Promise<void>;
  askQuestion: (question: string) => Promise<void>;
  loadBenchmarks: (reRun?: boolean) => Promise<void>;
}

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || "";

export const usePlatformStore = create<PlatformState>((set, get) => ({
  activeTab: "home",
  activeAnalysisId: PLATFORM_CONFIG.defaultDemoAnalysisId,
  repositories: [],
  understanding: null,
  graph: null,
  topCentralNodes: [],
  selectedNodeId: null,
  focusMode: false,
  impactMode: false,
  impactResult: null,
  aiHighlightedNodeIds: [],
  inspectedFile: null,
  chatHistory: [],
  benchmarkReport: null,
  isLoading: false,
  isAnalyzingRepo: false,
  isAskingAi: false,
  isRunningBenchmarks: false,
  error: null,

  setActiveTab: (tab) => set({ activeTab: tab }),

  loadInitialPlatformData: async (targetAnalysisId?: string) => {
    set({ isLoading: true, error: null });
    try {
      const listRes = await fetch(`${API_BASE}/api/repo/list`);
      const listData = await listRes.json();
      const repos: RepositoryMetadata[] = listData.repositories || [];
      const chosenId =
        targetAnalysisId ||
        get().activeAnalysisId ||
        listData.active_demo_id ||
        PLATFORM_CONFIG.defaultDemoAnalysisId;

      const [ovRes, grRes, unRes, bmRes] = await Promise.all([
        fetch(`${API_BASE}/api/repo/${chosenId}/overview`),
        fetch(`${API_BASE}/api/repo/${chosenId}/graph`),
        fetch(`${API_BASE}/api/repo/${chosenId}/understand`),
        fetch(`${API_BASE}/api/benchmarks/latest`),
      ]);

      if (!grRes.ok || !unRes.ok) {
        throw new Error(`Failed to load intelligence for revision ${chosenId}`);
      }

      const [ovData, grData, unData, bmData] = await Promise.all([
        ovRes.json(),
        grRes.json(),
        unRes.json(),
        bmRes.ok ? bmRes.json() : Promise.resolve(null),
      ]);

      const defaultNode =
        grData.nodes?.find(
          (n: GraphNode) =>
            n.file_path.includes("auth.service") || n.in_degree >= 2
        )?.id ||
        grData.nodes?.[0]?.id ||
        null;

      set({
        repositories: repos,
        activeAnalysisId: chosenId,
        understanding: unData,
        graph: grData,
        topCentralNodes: ovData.top_central_nodes || [],
        selectedNodeId: defaultNode,
        impactResult: null,
        aiHighlightedNodeIds: [],
        benchmarkReport: bmData,
        isLoading: false,
      });

      if (defaultNode) {
        await get().selectNode(defaultNode, false);
      }
    } catch (err) {
      set({
        isLoading: false,
        error: (err as Error).message || "Failed to initialize platform state.",
      });
    }
  },

  analyzeRepository: async (payload) => {
    set({ isAnalyzingRepo: true, error: null });
    try {
      const res = await fetch(`${API_BASE}/api/repo/analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Repository analysis failed.");
      }
      set({
        isAnalyzingRepo: false,
        chatHistory: [],
        inspectedFile: null,
      });
      await get().loadInitialPlatformData(data.analysis_id);
    } catch (err) {
      set({
        isAnalyzingRepo: false,
        error: (err as Error).message,
      });
    }
  },

  selectNode: async (nodeId, triggerImpact) => {
    set({ selectedNodeId: nodeId });
    if (!nodeId) {
      set({ impactResult: null });
      return;
    }
    const { activeAnalysisId, impactMode } = get();
    if (triggerImpact || impactMode) {
      try {
        const res = await fetch(
          `${API_BASE}/api/repo/${activeAnalysisId}/impact`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ target_id: nodeId }),
          }
        );
        if (res.ok) {
          const imp: ChangeImpactResult = await res.json();
          set({ impactResult: imp });
        }
      } catch {
        // Ignore transient errors
      }
    }
  },

  setFocusMode: (enabled) => set({ focusMode: enabled }),

  setImpactMode: async (enabled) => {
    set({ impactMode: enabled });
    const { selectedNodeId } = get();
    if (enabled && selectedNodeId) {
      await get().selectNode(selectedNodeId, true);
    }
  },

  inspectFile: async (filePath) => {
    if (!filePath) {
      set({ inspectedFile: null });
      return;
    }
    const { activeAnalysisId } = get();
    try {
      const res = await fetch(
        `${API_BASE}/api/repo/${activeAnalysisId}/file?path=${encodeURIComponent(filePath)}`
      );
      if (res.ok) {
        const data: FileInspectorPayload = await res.json();
        set({ inspectedFile: data, selectedNodeId: filePath });
      }
    } catch {
      // Ignore
    }
  },

  askQuestion: async (question) => {
    const trimmed = question.trim();
    if (!trimmed) return;
    const { activeAnalysisId, selectedNodeId, chatHistory } = get();
    set({ isAskingAi: true, error: null });
    try {
      const res = await fetch(`${API_BASE}/api/repo/${activeAnalysisId}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: trimmed,
          focused_node_id: selectedNodeId || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to generate AI response.");
      }

      const newTurn: ChatTurn = {
        id: `turn_${Date.now()}`,
        question: trimmed,
        answer: data.answer,
        confirmed_facts: data.confirmed_facts || [],
        inferred_conclusions: data.inferred_conclusions || [],
        citations: data.citations || [],
        highlight_node_ids: data.highlight_node_ids || [],
        is_unanswerable: data.is_unanswerable,
        provider_used: data.provider_used,
        retrieval_latency_ms: data.retrieval_latency_ms,
        generation_latency_ms: data.generation_latency_ms,
      };

      set({
        chatHistory: [newTurn, ...chatHistory],
        aiHighlightedNodeIds: newTurn.highlight_node_ids,
        isAskingAi: false,
      });

      if (newTurn.highlight_node_ids.length > 0) {
        await get().selectNode(newTurn.highlight_node_ids[0], true);
      }
    } catch (err) {
      set({
        isAskingAi: false,
        error: (err as Error).message,
      });
    }
  },

  loadBenchmarks: async (reRun = false) => {
    set({ isRunningBenchmarks: true });
    try {
      const res = await fetch(
        `${API_BASE}/api/benchmarks/${reRun ? "run" : "latest"}`,
        {
          method: reRun ? "POST" : "GET",
        }
      );
      if (res.ok) {
        const report = await res.json();
        set({ benchmarkReport: report, isRunningBenchmarks: false });
      } else {
        set({ isRunningBenchmarks: false });
      }
    } catch {
      set({ isRunningBenchmarks: false });
    }
  },
}));
