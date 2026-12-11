import { Router } from "express";
import { requireAuth } from "../../middleware/require-auth";
import * as controller from "./chats.controller";

export const chatsRouter = Router();

chatsRouter.use(requireAuth);

chatsRouter.get("/", controller.list);
chatsRouter.post("/", controller.create);
chatsRouter.get("/:chatId", controller.get);
chatsRouter.patch("/:chatId", controller.rename);
chatsRouter.delete("/:chatId", controller.remove);
