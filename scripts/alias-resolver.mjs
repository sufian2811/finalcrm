import path from "node:path";
import { pathToFileURL } from "node:url";

const root = process.cwd();
const EXTENSIONS = ["", ".ts", ".tsx", ".mts", ".js", "/index.ts", "/index.tsx"];

export async function resolve(specifier, context, next) {
  if (specifier.startsWith("@/")) {
    const target = path.join(root, "src", specifier.slice(2));
    for (const extension of EXTENSIONS) {
      try {
        return await next(pathToFileURL(target + extension).href, context);
      } catch {
        // Try the next candidate extension.
      }
    }
  }
  return next(specifier, context);
}
