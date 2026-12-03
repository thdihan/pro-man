#!/usr/bin/env node
// Launcher so agents can run the TypeScript server without a build step.
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const tsx = createRequire(import.meta.url).resolve("tsx/cli");
const child = spawn(process.execPath, [tsx, join(here, "..", "src", "index.ts")], { stdio: "inherit" });
child.on("exit", (code) => process.exit(code ?? 0));
