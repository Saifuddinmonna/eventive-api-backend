// Auth input validation
import { z } from "zod";
import { requiredString } from "../../utils/validation";
import { USER_ROLES } from "./auth.types";

// Signup data rules
export const signupSchema = z.object({
  name: requiredString("name", 100),
  email: z
    .string({ error: "email is required and must be a string" })
    .trim()
    .max(255, "email must be at most 255 characters")
    .email("email must be a valid email address"),
  password: z
    .string({ error: "password is required and must be a string" })
    .min(6, "password must be at least 6 characters")
    .max(72, "password must be at most 72 characters"),
  role: z
    .enum(USER_ROLES, { error: "role must be either 'attendee' or 'organizer'" })
    .optional(),
});

// Login data rules
export const loginSchema = z.object({
  email: z
    .string({ error: "email is required and must be a string" })
    .trim()
    .email("email must be a valid email address"),
  password: z
    .string({ error: "password is required and must be a string" })
    .min(1, "password is required"),
});

export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
