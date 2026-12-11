import { Router } from "express";
import { chatMessageRateLimiter } from "../../middleware/rate-limit";
import { requireAuth } from "../../middleware/require-auth";
import * as controller from "./chats.controller";

export const chatsRouter = Router();

chatsRouter.use(requireAuth);

chatsRouter.get("/", controller.list);
chatsRouter.post("/", controller.create);
chatsRouter.get("/:chatId", controller.get);
// Rename and/or change which documents the chat uses.
chatsRouter.patch("/:chatId", controller.update);
chatsRouter.post("/:chatId/messages", chatMessageRateLimiter, controller.sendMessage);
chatsRouter.delete("/:chatId", controller.remove);
