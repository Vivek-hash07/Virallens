import {
  applyStrategy,
  detectCreditCard,
  type PIIDetector,
  type PIIMatch,
  type PIIStrategy,
} from "langchain";

/**
 * PII policy: ONE list of rules, used in three places.
 *  1. Before a user message is stored or sent anywhere (scrubUserInput).
 *  2. As LangChain `piiMiddleware` inside the answer agent, on the user
 *     message, on retrieved document passages (tool results) and on model
 *     output (pii.middleware.ts).
 *  3. On what the output guardrail verifies and the UI displays (maskPii).
 *     Because the strategies are deterministic, the text the model saw is
 *     identical to the text we verify its quotes against.
 *
 * Scope: identifiers whose exposure causes real harm (payment cards, national
 * ids, credentials). Emails, names and URLs are NOT redacted: they're often
 * what users ask about ("what did john@acme.com approve?"), and the documents
 * belong to the user asking.
 */

export type PiiRule = {
  piiType: string;
  strategy: PIIStrategy;
  detector: PIIDetector;
};

function regexDetector(pattern: RegExp): PIIDetector {
  return (content) => {
    const matches: PIIMatch[] = [];
    for (const m of content.matchAll(new RegExp(pattern.source, pattern.flags.includes("g") ? pattern.flags : `${pattern.flags}g`))) {
      if (m.index === undefined) continue;
      matches.push({ text: m[0], start: m.index, end: m.index + m[0].length });
    }
    return matches;
  };
}

// US Social Security numbers (not 000/666/9xx area, not 00 group, not 0000 serial).
const SSN = /\b(?!000|666|9\d\d)\d{3}-(?!00)\d{2}-(?!0000)\d{4}\b/;

// Common credential formats: OpenAI/Anthropic-style keys, AWS access keys,
// GitHub and Slack tokens, PEM private key blocks.
const SECRET =
  /(?:\bsk-(?:ant-|proj-)?[A-Za-z0-9_-]{20,}|\bAKIA[0-9A-Z]{16}\b|\bgh[pousr]_[A-Za-z0-9]{36,}\b|\bxox[abpr]-[A-Za-z0-9-]{10,}|-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----)/;

// IBAN: 2-letter country, 2 check digits, 11-30 alphanumerics (spaces allowed).
const IBAN = /\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){2,7}(?: ?[A-Z0-9]{1,3})?\b/;

export const PII_RULES: PiiRule[] = [
  // Card numbers: Luhn-validated by LangChain's built-in detector. Masked
  // (last 4 kept), so "which card was charged?" still gets a useful answer.
  { piiType: "credit_card", strategy: "mask", detector: detectCreditCard },
  { piiType: "ssn", strategy: "redact", detector: regexDetector(SSN) },
  { piiType: "iban", strategy: "mask", detector: regexDetector(IBAN) },
  { piiType: "secret", strategy: "redact", detector: regexDetector(SECRET) },
];

/** Applies every rule to `text`. Returns the result and the types found. */
export function applyPiiRules(text: string): { text: string; found: string[] } {
  let result = text;
  const found: string[] = [];
  for (const rule of PII_RULES) {
    const matches = rule.detector(result);
    if (matches.length === 0) continue;
    result = applyStrategy(result, matches, rule.strategy, rule.piiType);
    found.push(rule.piiType);
  }
  return { text: result, found };
}

/** For text going to the UI or to verification (document passages, answers). */
export function maskPii(text: string): string {
  return applyPiiRules(text).text;
}

/**
 * For a user's question, before it is stored, cached or sent to any model.
 * Returns which PII types were removed, so the UI can tell the user.
 */
export function scrubUserInput(text: string): { text: string; redacted: string[] } {
  const { text: scrubbed, found } = applyPiiRules(text);
  return { text: scrubbed, redacted: found };
}
