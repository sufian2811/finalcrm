/**
 * Lets `node scripts/*.ts` resolve the project's `@/*` TypeScript path alias,
 * so CLI scripts can import the same modules the Next.js app uses.
 *
 *   node --import ./scripts/alias-hook.mjs scripts/generate-agent-report.ts
 */
import { register } from "node:module";
import { pathToFileURL } from "node:url";

register("./alias-resolver.mjs", pathToFileURL("./scripts/"));
