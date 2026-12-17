import path from "node:path";
import { loadEnvConfig } from "@next/env";

/**
 * Read a server-only setting from the repo-root .env (one .env for the whole project).
 * next.config.ts loads it too, but the proxy can run in its own context, so load it here as well.
 */
let loaded = false;

export function serverEnv(name: string): string | undefined {
  if (!process.env[name] && !loaded) {
    loadEnvConfig(path.resolve(process.cwd(), ".."), process.env.NODE_ENV !== "production", { info: () => {}, error: console.error });
    loaded = true;
  }
  return process.env[name];
}
