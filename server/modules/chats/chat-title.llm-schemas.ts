import { z } from "zod";

export const chatTitleSchema = z.object({
  title: z
    .string()
    .describe(
      "A short, specific title for the conversation: 2-6 words, sentence case, no quotes, no trailing punctuation. Name the topic, not the act of asking (\"Enterprise refund window\", not \"Question about refunds\").",
    ),
});
