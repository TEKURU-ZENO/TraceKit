import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Tracekit — Architectural Codebase Intelligence & Whole-System Reasoning",
  description:
    "Give it a repository. Receive an interactive dependency map, a 4-level hierarchical onboarding dossier, deterministic blast-radius analysis, and source-grounded GraphRAG answers.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      data-type="software"
      data-ground="obsidian"
      className="dark"
    >
      <body
        style={{ fontFamily: "var(--font-jakarta)" }}
        className="min-h-screen bg-[#050507] text-[#f4f5f8] antialiased"
      >
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:rounded-full focus:bg-emerald-500 focus:text-black focus:font-semibold"
        >
          Skip to main content
        </a>
        {children}
      </body>
    </html>
  );
}
