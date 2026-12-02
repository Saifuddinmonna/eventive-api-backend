// Request type extension
import type { AuthPayload } from "../modules/auth/auth.types";

declare global {
  namespace Express {
    interface Request {
      // Token theke user
      user?: AuthPayload;
    }
  }
}

export {};
