import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: [
    "@tracekit/config",
    "@tracekit/utils",
    "@tracekit/parser",
    "@tracekit/graph-engine",
    "@tracekit/ui",
    "@tracekit/api",
  ],
  outputFileTracingRoot: path.join(__dirname, "../../"),
  outputFileTracingIncludes: {
    "/api/[[...route]]": [
      "../../storage/RepositoryKnowledge/**/*",
      "../../storage/benchmarks/latest_report.json",
    ],
  },
};

export default nextConfig;
