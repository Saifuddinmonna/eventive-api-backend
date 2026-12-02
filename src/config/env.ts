/// <reference types="node" />
// Env variable load kora
import dotenv from "dotenv";

dotenv.config({ quiet: true });

// Required variable checking
const required = (name: string): string => {
  const value = process.env[name];
  if (value === undefined || value.trim() === "") {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value.trim();
};

// Port number parsing
const parsePort = (raw: string | undefined): number => {
  const port = Number(raw);
  return Number.isInteger(port) && port > 0 && port < 65536 ? port : 5000;
};

// Final env object
export const env = {
  DATABASE_URL: required("DATABASE_URL"),
  // Neon pooled connection
  DATABASE_URL_POOLED: process.env.DATABASE_URL_POOLED?.trim() || undefined,
  JWT_SECRET: required("JWT_SECRET"),
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN?.trim() || "7d",
  PORT: parsePort(process.env.PORT),
  NODE_ENV: process.env.NODE_ENV ?? "development",
} as const;
