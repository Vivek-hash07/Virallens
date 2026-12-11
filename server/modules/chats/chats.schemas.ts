import { z } from "zod";

export const MAX_MESSAGE_CHARS = 4000;
export const MAX_SCOPED_DOCUMENTS = 200;

export const conversationIdParamSchema = z.object({
  chatId: z.uuid("Chat not found."),
});

export const createConversationSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  // Start a chat already limited to some documents (e.g. "Ask" on a doc).
  documentIds: z.array(z.uuid()).max(MAX_SCOPED_DOCUMENTS).optional(),
});

export const updateConversationSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Enter a title.")
      .max(120, "Title is too long.")
      .optional(),
    /** null or [] means all documents. */
    documentIds: z
      .array(z.uuid("Unknown document."))
      .max(MAX_SCOPED_DOCUMENTS)
      .nullable()
      .optional(),
  })
  .refine((v) => v.title !== undefined || v.documentIds !== undefined, {
    message: "Nothing to update.",
  });

export const sendMessageSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, "Type a question.")
    .max(MAX_MESSAGE_CHARS, `Keep questions under ${MAX_MESSAGE_CHARS} characters.`),
});
