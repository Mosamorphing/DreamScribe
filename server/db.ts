import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "@shared/schema";
import "./env";

const { Pool } = pg;

export type AppDatabase = NodePgDatabase<typeof schema>;

const connectionString = process.env.DATABASE_URL?.trim();
const requiresSsl =
  process.env.PGSSLMODE === "require" ||
  connectionString?.includes("sslmode=require") === true;

export const isDatabaseConfigured = Boolean(connectionString);

export const pool = connectionString
  ? new Pool({
      connectionString,
      ssl: requiresSsl ? { rejectUnauthorized: false } : undefined,
    })
  : null;

if (pool) {
  pool.on("error", (error) => {
    console.error("Unexpected Postgres pool error", error);
  });
}

export const db: AppDatabase | null = pool ? drizzle(pool, { schema }) : null;
