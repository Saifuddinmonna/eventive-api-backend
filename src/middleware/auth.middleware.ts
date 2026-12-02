// Token verification middleware
import type { RequestHandler } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env";
import { AppError } from "../utils/AppError";
import { USER_ROLES, type AuthPayload, type UserRole } from "../modules/auth/auth.types";

// Bearer token pattern
const BEARER_PATTERN = /^Bearer\s+(\S+)$/i;

// Header theke token
const extractToken = (header: string | undefined): string | null => {
  if (!header) return null;
  const value = header.trim();
  if (value === "") return null;
  const bearer = BEARER_PATTERN.exec(value);
  if (bearer) return bearer[1] ?? null;
  return /\s/.test(value) ? null : value;
};

// Payload shape checking
const isAuthPayload = (value: unknown): value is AuthPayload => {
  if (typeof value !== "object" || value === null) return false;
  const { id, role } = value as Record<string, unknown>;
  return (
    typeof id === "number" &&
    Number.isInteger(id) &&
    typeof role === "string" &&
    (USER_ROLES as readonly string[]).includes(role)
  );
};

// Login check middleware
export const authenticate: RequestHandler = (req, _res, next) => {
  const token = extractToken(req.headers.authorization);
  if (!token) {
    throw new AppError(401, "Authentication token is missing or malformed");
  }

  let decoded: string | jwt.JwtPayload;
  try {
    // Token signature verification
    decoded = jwt.verify(token, env.JWT_SECRET, { algorithms: ["HS256"] });
  } catch (error) {
    // Expired token case
    if (error instanceof jwt.TokenExpiredError) {
      throw new AppError(401, "Token has expired");
    }
    throw new AppError(401, "Invalid authentication token");
  }

  if (!isAuthPayload(decoded)) {
    throw new AppError(401, "Invalid authentication token");
  }

  // User info attaching
  req.user = { id: decoded.id, role: decoded.role };
  next();
};

// Role based access
export const authorize =
  (...allowedRoles: UserRole[]): RequestHandler =>
  (req, _res, next) => {
    if (!req.user) {
      throw new AppError(401, "Authentication required");
    }
    if (!allowedRoles.includes(req.user.role)) {
      throw new AppError(403, "You do not have permission to perform this action");
    }
    next();
  };
