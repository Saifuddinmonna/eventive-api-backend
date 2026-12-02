// Auth routes definition
import { Router } from "express";
import { validate } from "../../middleware/validate.middleware";
import * as authController from "./auth.controller";
import { loginSchema, signupSchema } from "./auth.validation";

const router = Router();

// Public routes
router.post("/signup", validate({ body: signupSchema }), authController.signup);
router.post("/login", validate({ body: loginSchema }), authController.login);

export default router;
