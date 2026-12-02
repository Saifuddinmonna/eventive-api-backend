import type { ErrorRequestHandler, RequestHandler } from "express";
import { AppError } from "../utils/AppError";

/** Any request that did not match a route. */
export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(new AppError(404, `Route not found: ${req.method} ${req.originalUrl}`));
};

interface BodyParserError {
  type?: string;
}

/**
 * Centralized error handler (four parameters – Express recognises it by its arity).
 * Express 5 forwards rejected promises from async handlers here automatically, so
 * sync and async errors from route → controller → service → repository all end up in this function.
 * Stack traces and raw SQL errors are logged, never sent to the client.
 */
export const errorHandler: ErrorRequestHandler = (err: unknown, _req, res, next) => {
  if (res.headersSent) {
    next(err);
    return;
  }

  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      message: err.message,
      ...(err.errors && err.errors.length > 0 ? { errors: err.errors } : {}),
    });
    return;
  }

  // Malformed JSON body (thrown by express.json()).
  if (err instanceof SyntaxError && (err as BodyParserError).type === "entity.parse.failed") {
    res.status(400).json({ success: false, message: "Invalid JSON in request body" });
    return;
  }
  if ((err as BodyParserError | null)?.type === "entity.too.large") {
    res.status(413).json({ success: false, message: "Request body is too large" });
    return;
  }

  console.error("Unhandled error:", err);
  res.status(500).json({ success: false, message: "Internal Server Error" });
};
