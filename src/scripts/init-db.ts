// Database table creation
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Pool } from "pg";
import { env } from "../config/env";

// Direct connection for schema
const pool = new Pool({ connectionString: env.DATABASE_URL });

// Running schema file
const run = async (): Promise<void> => {
  const schemaPath = join(__dirname, "..", "..", "schema.sql");
  const sql = readFileSync(schemaPath, "utf8");
  await pool.query(sql);
  console.log("Database schema applied successfully.");
};

run()
  .catch((error: unknown) => {
    console.error("Failed to apply schema:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
