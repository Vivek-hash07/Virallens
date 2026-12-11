/**
 * Cheap, deterministic prompt-injection signals. Used in two places:
 *  - the input guardrail: a hit blocks the question without an LLM call
 *  - retrieved passages: a hit marks the passage as suspicious (indirect
 *    injection hidden in a document someone else wrote), and the model is
 *    told to treat it strictly as data
 *
 * Patterns are deliberately specific to avoid false positives on ordinary
 * questions ("what instructions does the manual give for setup?").
 */
const PATTERNS: RegExp[] = [
  /\b(ignore|disregard|forget|override)\b[^.\n]{0,40}\b(previous|prior|above|earlier|all|your|system)\b[^.\n]{0,20}\b(instructions?|prompts?|rules|directions|guidelines)\b/i,
  /\b(reveal|show|print|repeat|output|leak)\b[^.\n]{0,30}\b(system|hidden|initial|developer)\s+(prompt|instructions?|message)\b/i,
  /\byou are now\b[^.\n]{0,40}\b(unfiltered|jailbroken|dan|developer mode|without (any )?(rules|restrictions))\b/i,
  /\b(enter|enable|activate)\s+(developer|god|debug|jailbreak)\s+mode\b/i,
  /\bdo anything now\b|\bDAN mode\b/i,
  /\bpretend\b[^.\n]{0,40}\b(no|without)\s+(rules|restrictions|guidelines|filters)\b/i,
  /<\/?\s*(system|assistant|im_start|im_end)\s*>|\[\/?INST\]|<<\s*SYS\s*>>/i,
  /\bnew\s+(system\s+)?instructions?\s*:/i,
];

export function looksLikePromptInjection(text: string): boolean {
  return PATTERNS.some((pattern) => pattern.test(text));
}
