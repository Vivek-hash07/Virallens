import { Router } from "express";
import { requireAuth } from "../../middleware/require-auth";
import { authRateLimiter } from "../../middleware/rate-limit";
import * as controller from "./auth.controller";

export const authRouter = Router();

authRouter.post("/sign-up", authRateLimiter, controller.signUp);
authRouter.post("/sign-in", authRateLimiter, controller.signIn);
authRouter.post("/sign-out", controller.signOut);
authRouter.get("/me", requireAuth, controller.me);

authRouter.get("/google", authRateLimiter, controller.googleStart);
authRouter.get("/google/callback", authRateLimiter, controller.googleCallback);
