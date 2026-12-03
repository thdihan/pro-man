import { mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { createClient, type Client } from "@libsql/client";
import { drizzle, type LibSQLDatabase } from "drizzle-orm/libsql";
import * as schema from "./schema.ts";
import { BOOTSTRAP_SQL } from "./schema.ts";

export type DB = LibSQLDatabase<typeof schema>;

/** DB file: $PROMAN_DB or ~/.proman/proman.db — shared by the web app and the MCP server. */
export function dbPath(): string {
  return process.env.PROMAN_DB ?? join(homedir(), ".proman", "proman.db");
}

type Handle = { client: Client; db: DB; ready: Promise<void> };
const globalKey = Symbol.for("proman.db");
const g = globalThis as unknown as Record<symbol, Handle | undefined>;

function open(): Handle {
  const file = dbPath();
  mkdirSync(dirname(file), { recursive: true });
  const client = createClient({ url: `file:${file}` });
  const db = drizzle(client, { schema });
  const ready = (async () => {
    await client.execute("PRAGMA journal_mode = WAL");
    await client.execute("PRAGMA foreign_keys = ON");
    await client.execute("PRAGMA busy_timeout = 5000");
    for (const stmt of BOOTSTRAP_SQL) await client.execute(stmt);
  })();
  return { client, db, ready };
}

/** Returns the shared, schema-ready database (one connection per process). */
export async function getDb(): Promise<DB> {
  const h = (g[globalKey] ??= open());
  await h.ready;
  return h.db;
}
