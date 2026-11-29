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
};

export default nextConfig;
