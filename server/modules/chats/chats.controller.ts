import type { Request, Response } from "express";
import { validate } from "../../lib/validate";
import {
  conversationIdParamSchema,
  createConversationSchema,
  renameConversationSchema,
} from "./chats.schemas";
import * as chatsService from "./chats.service";

export async function list(req: Request, res: Response) {
  const chats = await chatsService.listChats(req.user!.id);
  res.json({ chats });
}

export async function create(req: Request, res: Response) {
  const { title } = validate(createConversationSchema, req.body ?? {});
  const chat = await chatsService.createChat(req.user!.id, title);
  res.status(201).json({ chat });
}

export async function get(req: Request, res: Response) {
  const { chatId } = validate(conversationIdParamSchema, req.params);
  const result = await chatsService.getChat(req.user!.id, chatId);
  res.json(result);
}

export async function rename(req: Request, res: Response) {
  const { chatId } = validate(conversationIdParamSchema, req.params);
  const { title } = validate(renameConversationSchema, req.body);
  const chat = await chatsService.renameChat(req.user!.id, chatId, title);
  res.json({ chat });
}

export async function remove(req: Request, res: Response) {
  const { chatId } = validate(conversationIdParamSchema, req.params);
  await chatsService.deleteChat(req.user!.id, chatId);
  res.status(204).end();
}
