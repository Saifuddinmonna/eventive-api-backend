// Server shuru kora
import app from "./app";
import { pool } from "./config/db";
import { env } from "./config/env";

const start = async (): Promise<void> => {
  // Database connection test
  await pool.query("SELECT 1");

  const server = app.listen(env.PORT, () => {
    console.log(`EventHive API listening on port ${env.PORT} (${env.NODE_ENV})`);
  });

  // Graceful shutdown handling
  const shutdown = (signal: string): void => {
    console.log(`${signal} received – shutting down gracefully`);
    server.close(() => {
      pool.end().finally(() => process.exit(0));
    });
  };
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
};

start().catch((error: unknown) => {
  console.error("Failed to start server:", error instanceof Error ? error.message : error);
  process.exit(1);
});
