import type { PublicUser } from "../modules/users/user.types";

declare global {
  namespace Express {
    interface Request {
      /** Set by the requireAuth middleware. */
      user?: PublicUser;
      /** Hash of the current session token, set by requireAuth. */
      sessionId?: string;
    }
  }
}

export {};
