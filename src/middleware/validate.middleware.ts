// Zod validation middleware
import type { RequestHandler } from "express";
import type { ZodError, ZodType } from "zod";
import { AppError, type FieldError } from "../utils/AppError";

interface Schemas {
  body?: ZodType;
  params?: ZodType;
  query?: ZodType;
}

// Error message formatting
const formatIssues = (error: ZodError, fallbackField: string): FieldError[] =>
  error.issues.map((issue) => ({
    field: issue.path.length > 0 ? issue.path.join(".") : fallbackField,
    message: issue.message,
  }));

// Request data checking
export const validate =
  (schemas: Schemas): RequestHandler =>
  (req, res, next) => {
    const errors: FieldError[] = [];

    // Path param checking
    if (schemas.params) {
      const result = schemas.params.safeParse(req.params);
      if (!result.success) errors.push(...formatIssues(result.error, "params"));
    }

    // Query string checking
    if (schemas.query) {
      const result = schemas.query.safeParse(req.query);
      if (result.success) res.locals.query = result.data;
      else errors.push(...formatIssues(result.error, "query"));
    }

    // Body data checking
    if (schemas.body) {
      const result = schemas.body.safeParse(req.body ?? {});
      if (result.success) req.body = result.data;
      else errors.push(...formatIssues(result.error, "body"));
    }

    // Error thakle 400
    if (errors.length > 0) {
      return next(new AppError(400, "Validation Error", errors));
    }
    next();
  };
