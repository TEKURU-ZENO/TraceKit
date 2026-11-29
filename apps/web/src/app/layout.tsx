import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Tracekit — AI Codebase Intelligence & Whole-Codebase Understanding Platform",
  description:
    "Understand software. Explore architecture. Reason about structural change impact with verifiable AST and semantic evidence.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#060b14] text-slate-100 antialiased selection:bg-sky-500/30 selection:text-sky-200">
        {children}
      </body>
    </html>
  );
}
