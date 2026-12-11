import { z } from "zod";

export const groundednessSchema = z.object({
  verdict: z
    .enum(["supported", "partially_supported", "unsupported"])
    .describe(
      "supported: every factual claim in the answer is stated in, or directly follows from, the cited passages. partially_supported: at least one claim is not backed by them. unsupported: the answer is not backed by the passages.",
    ),
  unsupportedClaims: z
    .array(z.string())
    .max(5)
    .describe("Claims not backed by the passages (empty when supported)."),
});

export type Groundedness = z.infer<typeof groundednessSchema>;
