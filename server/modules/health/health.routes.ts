import { Router } from "express";
import { checkHealth } from "./health.service";

export const healthRouter = Router();

healthRouter.get("/", async (_req, res) => {
  const status = await checkHealth();
  res.status(status.ok ? 200 : 503).json(status);
});
