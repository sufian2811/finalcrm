import path from "node:path";
import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";

const projectRoot = path.dirname(fileURLToPath(import.meta.url));

const nextConfig: NextConfig = {
  // Stray package-lock.json files in C:\Users\socia\Downloads and in the parent
  // ssearockcrm folder made Next infer Downloads (~1,950 files, including videos
  // and PDFs) as the workspace root, so module resolution and file tracing
  // walked that whole tree. Pin the root to this project.
  outputFileTracingRoot: projectRoot,
  // Lets a verification build run without clobbering a running dev server's
  // .next directory: NEXT_DIST_DIR=.next-check next build
  distDir: process.env.NEXT_DIST_DIR || ".next",
  experimental: {
    // Shared cPanel hosting (CloudLinux) limits memory and the number of
    // processes; one build worker keeps `npm run build` under those limits.
    cpus: 1,
    workerThreads: false,
    serverActions: {
      // HR onboarding uploads multiple documents (up to 10 MB each).
      bodySizeLimit: "50mb",
    },
  },
};

export default nextConfig;
