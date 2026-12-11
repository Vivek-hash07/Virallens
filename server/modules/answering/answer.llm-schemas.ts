import { z } from "zod";

/** The answer agent's structured final response (LangChain responseFormat). */
export const answerDraftSchema = z.object({
  outcome: z
    .enum(["answered", "not_found", "clarify"])
    .describe(
      "answered: the passages contain the answer. not_found: they don't (say so; never guess or use outside knowledge). clarify: the question is too ambiguous to search; ask one short clarifying question.",
    ),
  answer: z
    .string()
    .describe(
      "The reply in Markdown. For 'answered', put a source marker like [S2] right after every sentence or bullet that states a fact from the documents. For 'not_found', briefly say what you looked for and that the documents don't cover it.",
    ),
  citations: z
    .array(
      z.object({
        sourceId: z.string().describe("The passage id, e.g. S2."),
        quote: z
          .string()
          .describe(
            "A short span (under 200 characters) copied VERBATIM from that passage that supports the claim. Copy table rows exactly as written.",
          ),
      }),
    )
    // No .max() here: a schema violation makes LangChain retry through a
    // code path that crashes this agent (see answer-agent.ts). The number of
    // citations is capped in code instead (citation-check.ts).
    .describe(
      "One entry per claim: each fact you state gets an entry with the exact quote that supports it. The same passage may appear in several entries with different quotes. Aim for at most 12 entries. Empty unless outcome is 'answered'.",
    ),
});

export type AnswerDraft = z.infer<typeof answerDraftSchema>;
