import type { Request, Response } from "express";
import { validate } from "../../lib/validate";
import {
  conversationIdParamSchema,
  createConversationSchema,
  sendMessageSchema,
  updateConversationSchema,
} from "./chats.schemas";
import * as chatsService from "./chats.service";

export async function list(req: Request, res: Response) {
  const chats = await chatsService.listChats(req.user!.id);
  res.json({ chats });
}

export async function create(req: Request, res: Response) {
  const input = validate(createConversationSchema, req.body ?? {});
  const chat = await chatsService.createChat(req.user!.id, input);
  res.status(201).json({ chat });
}

export async function get(req: Request, res: Response) {
  const { chatId } = validate(conversationIdParamSchema, req.params);
  const result = await chatsService.getChat(req.user!.id, chatId);
  res.json(result);
}

export async function update(req: Request, res: Response) {
  const { chatId } = validate(conversationIdParamSchema, req.params);
  const input = validate(updateConversationSchema, req.body);
  const chat = await chatsService.updateChat(req.user!.id, chatId, input);
  res.json({ chat });
}

export async function sendMessage(req: Request, res: Response) {
  const { chatId } = validate(conversationIdParamSchema, req.params);
  const { content } = validate(sendMessageSchema, req.body);
  const result = await chatsService.sendMessage(req.user!.id, chatId, content);
  res.status(201).json(result);
}

export async function remove(req: Request, res: Response) {
  const { chatId } = validate(conversationIdParamSchema, req.params);
  await chatsService.deleteChat(req.user!.id, chatId);
  res.status(204).end();
}
