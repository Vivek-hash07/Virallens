import { z } from "zod";

export const conversationIdParamSchema = z.object({
  chatId: z.uuid("Chat not found."),
});

export const createConversationSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
});

export const renameConversationSchema = z.object({
  title: z.string().trim().min(1, "Enter a title.").max(120, "Title is too long."),
});
