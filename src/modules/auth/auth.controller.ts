// Auth request handlers
import type { RequestHandler } from "express";
import { sendSuccess } from "../../utils/response";
import * as authService from "./auth.service";
import type { LoginInput, SignupInput } from "./auth.validation";

// Signup request handling
export const signup: RequestHandler = async (req, res) => {
  const user = await authService.signup(req.body as SignupInput);
  sendSuccess(res, 201, "User registered successfully", user);
};

// Login request handling
export const login: RequestHandler = async (req, res) => {
  const result = await authService.login(req.body as LoginInput);
  sendSuccess(res, 200, "Login successful", result);
};
