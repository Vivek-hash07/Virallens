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

const HEARTBEAT_MS = 15_000;

/**
 * Answers a question as a Server-Sent Events stream:
 *   user_message → status* → title? → assistant_message → done
 * or `error`. Validation and ownership are checked first, so those failures
 * are still ordinary JSON responses with status codes.
 *
 * If the client disconnects, the answer still completes and is stored, so it
 * shows up when the chat is reopened.
 */
export async function sendMessage(req: Request, res: Response) {
  const { chatId } = validate(conversationIdParamSchema, req.params);
  const { content } = validate(sendMessageSchema, req.body);
  await chatsService.assertChatOwner(req.user!.id, chatId);

  res.status(200);
  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders();

  const write = (event: string, data: unknown) => {
    if (!res.writableEnded) res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };
  // Comments keep proxies from closing an idle connection.
  const heartbeat = setInterval(() => {
    if (!res.writableEnded) res.write(": keep-alive\n\n");
  }, HEARTBEAT_MS);

  try {
    await chatsService.sendMessage(req.user!.id, chatId, content, ({ event, data }) =>
      write(event, data),
    );
    write("done", {});
  } catch (err) {
    req.log.error({ err }, "streaming answer failed");
    write("error", {
      message: "Something went wrong while answering. Please try again.",
      requestId: req.id,
    });
  } finally {
    clearInterval(heartbeat);
    res.end();
  }
}

export async function remove(req: Request, res: Response) {
  const { chatId } = validate(conversationIdParamSchema, req.params);
  await chatsService.deleteChat(req.user!.id, chatId);
  res.status(204).end();
}
