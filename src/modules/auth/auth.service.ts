// Auth business logic
import bcrypt from "bcrypt";
import jwt, { type SignOptions } from "jsonwebtoken";
import { env } from "../../config/env";
import { AppError } from "../../utils/AppError";
import * as authRepository from "./auth.repository";
import type { LoginInput, SignupInput } from "./auth.validation";
import type { AuthPayload, LoginResult, PublicUser } from "./auth.types";

// Bcrypt salt rounds
const SALT_ROUNDS = 10;
const UNIQUE_VIOLATION = "23505";

// Timing attack protection
const DUMMY_HASH = bcrypt.hashSync("eventhive-dummy-password", SALT_ROUNDS);

// Duplicate email checking
const isUniqueViolation = (error: unknown): boolean =>
  typeof error === "object" && error !== null && (error as { code?: string }).code === UNIQUE_VIOLATION;

// New user registration
export const signup = async (input: SignupInput): Promise<PublicUser> => {
  const existing = await authRepository.findByEmail(input.email);
  if (existing) {
    throw new AppError(409, "Email is already registered");
  }

  // Password hashing
  const hashedPassword = await bcrypt.hash(input.password, SALT_ROUNDS);

  try {
    return await authRepository.create({
      name: input.name,
      email: input.email,
      password: hashedPassword,
      role: input.role ?? "attendee",
    });
  } catch (error) {
    // Duplicate email race
    if (isUniqueViolation(error)) {
      throw new AppError(409, "Email is already registered");
    }
    throw error;
  }
};

// User login process
export const login = async (input: LoginInput): Promise<LoginResult> => {
  const user = await authRepository.findByEmail(input.email);

  // Password matching
  const passwordMatches = await bcrypt.compare(input.password, user?.password ?? DUMMY_HASH);
  if (!user || !passwordMatches) {
    throw new AppError(401, "Invalid email or password");
  }

  // Token creation
  const payload: AuthPayload = { id: user.id, role: user.role };
  const token = jwt.sign(payload, env.JWT_SECRET, {
    algorithm: "HS256",
    expiresIn: env.JWT_EXPIRES_IN as SignOptions["expiresIn"],
  });

  return {
    token,
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
  };
};
