// Database connection pool
import { Pool, type PoolClient, type QueryResult, type QueryResultRow } from "pg";
import { env } from "./env";

export const pool = new Pool({
  connectionString: env.DATABASE_URL_POOLED ?? env.DATABASE_URL,
  max: 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 10_000,
});

// Idle client errors
pool.on("error", (err) => {
  console.error("Unexpected error on idle PostgreSQL client:", err.message);
});

// Pool or client
export interface Queryable {
  query<R extends QueryResultRow = QueryResultRow>(
    text: string,
    values?: unknown[],
  ): Promise<QueryResult<R>>;
}

// Transaction er helper
export const withTransaction = async <T>(work: (client: PoolClient) => Promise<T>): Promise<T> => {
  const client = await pool.connect();
  let rollbackFailed = false;
  try {
    // Transaction shuru
    await client.query("BEGIN");
    const result = await work(client);
    // Saving all changes
    await client.query("COMMIT");
    return result;
  } catch (error) {
    try {
      // Error hole rollback
      await client.query("ROLLBACK");
    } catch {
      rollbackFailed = true;
    }
    throw error;
  } finally {
    // Pool e ferot
    client.release(rollbackFailed);
  }
};
