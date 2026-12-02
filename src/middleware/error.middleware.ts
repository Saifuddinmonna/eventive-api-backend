// Central error handling
import type { ErrorRequestHandler, RequestHandler } from "express";
import { AppError } from "../utils/AppError";

// Unknown route handling
export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(new AppError(404, `Route not found: ${req.method} ${req.originalUrl}`));
};

interface BodyParserError {
  type?: string;
}

// Final error handler
export const errorHandler: ErrorRequestHandler = (err: unknown, _req, res, next) => {
  if (res.headersSent) {
    next(err);
    return;
  }

  // Known error response
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      message: err.message,
      ...(err.errors && err.errors.length > 0 ? { errors: err.errors } : {}),
    });
    return;
  }

  // Broken JSON body
  if (err instanceof SyntaxError && (err as BodyParserError).type === "entity.parse.failed") {
    res.status(400).json({ success: false, message: "Invalid JSON in request body" });
    return;
  }
  if ((err as BodyParserError | null)?.type === "entity.too.large") {
    res.status(413).json({ success: false, message: "Request body is too large" });
    return;
  }

  // Unknown error logging
  console.error("Unhandled error:", err);
  res.status(500).json({ success: false, message: "Internal Server Error" });
};
