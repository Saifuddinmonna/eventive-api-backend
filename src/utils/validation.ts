// Shared validation rules
import { z } from "zod";

// Maximum integer value
const MAX_INT = 2_147_483_647;

// Required text field
export const requiredString = (label: string, max: number) =>
  z
    .string({ error: `${label} is required and must be a string` })
    .trim()
    .min(1, `${label} must not be empty`)
    .max(max, `${label} must be at most ${max} characters`);

// Positive whole number
export const positiveInt = (label: string) =>
  z
    .number({ error: `${label} is required and must be a number` })
    .int(`${label} must be an integer`)
    .min(1, "Must be at least 1")
    .max(MAX_INT, `${label} is too large`);

// Price with decimals
export const priceNumber = z
  .number({ error: "price is required and must be a number" })
  .min(0, "price must be 0 or greater")
  .max(99_999_999.99, "price is too large")
  .refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6, {
    message: "price must have at most 2 decimal places",
  });

// ISO date pattern
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/i;

// Date string conversion
export const dateTimeString = z
  .string({ error: "date is required and must be an ISO date string" })
  .trim()
  .refine((value) => DATE_PATTERN.test(value) && !Number.isNaN(Date.parse(value)), {
    message: "date must be a valid ISO 8601 date-time (e.g. 2026-12-10T10:00:00.000Z)",
  })
  .transform((value) => new Date(value));

// Id param checking
export const idParamSchema = z.object({
  id: z
    .string()
    .regex(/^[1-9]\d*$/, "id must be a positive integer")
    .refine((value) => Number(value) <= MAX_INT, { message: "id is too large" }),
});

// String to number
export const toId = (raw: string | string[] | undefined): number => Number(Array.isArray(raw) ? raw[0] : raw);
