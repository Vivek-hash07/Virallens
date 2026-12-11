import { z } from "zod";

export const documentOverviewSchema = z.object({
  summary: z
    .string()
    .describe(
      "2-4 plain sentences: what this document is, who it is for, and what it covers. Only state what the text supports.",
    ),
  keyTopics: z
    .array(z.string())
    .min(1)
    .max(6)
    .describe("3-6 short topic labels (1-4 words each) covered by the document."),
  suggestedQuestions: z
    .array(z.string())
    .min(1)
    .max(5)
    .describe(
      "3-5 specific questions a reader could ask that THIS document answers directly. Prefer concrete facts, numbers, dates, policies and table values.",
    ),
});

export type DocumentOverview = z.infer<typeof documentOverviewSchema>;
