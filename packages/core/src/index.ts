/**
 * @proman/core: shared constants, prompt templates, API types and the typed client for the ProMan
 * API. The domain logic, database and MCP server live in the Python backend (backend/proman).
 */
export * from "./constants.ts";
export * from "./prompts.ts";
export * from "./types.ts";
export * from "./client.ts";

export const PROMAN_VERSION = "0.5.0";
