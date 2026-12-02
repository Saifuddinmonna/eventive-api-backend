import type { RequestHandler } from "express";
import type { ZodError, ZodType } from "zod";
import { AppError, type FieldError } from "../utils/AppError";

interface Schemas {
  body?: ZodType;
  params?: ZodType;
  query?: ZodType;
}

const formatIssues = (error: ZodError, fallbackField: string): FieldError[] =>
  error.issues.map((issue) => ({
    field: issue.path.length > 0 ? issue.path.join(".") : fallbackField,
    message: issue.message,
  }));

/**
 * Validates request body / path params / query string with Zod.
 * On success, `req.body` is replaced by the parsed (trimmed, stripped, typed) value.
 * Parsed query values are exposed on `res.locals.query` (Express 5 makes `req.query` read-only).
 */
export const validate =
  (schemas: Schemas): RequestHandler =>
  (req, res, next) => {
    const errors: FieldError[] = [];

    if (schemas.params) {
      const result = schemas.params.safeParse(req.params);
      if (!result.success) errors.push(...formatIssues(result.error, "params"));
    }

    if (schemas.query) {
      const result = schemas.query.safeParse(req.query);
      if (result.success) res.locals.query = result.data;
      else errors.push(...formatIssues(result.error, "query"));
    }

    if (schemas.body) {
      const result = schemas.body.safeParse(req.body ?? {});
      if (result.success) req.body = result.data;
      else errors.push(...formatIssues(result.error, "body"));
    }

    if (errors.length > 0) {
      return next(new AppError(400, "Validation Error", errors));
    }
    next();
  };
