/** Tags around the current question in the agent's user message. */
export const QUESTION_OPEN = "<question>\n";
export const QUESTION_CLOSE = "\n</question>";

/** Splits the agent's user message into the current question and earlier context. */
export function splitQuestion(content: string): { question: string; context: string } {
  const start = content.lastIndexOf(QUESTION_OPEN);
  const end = content.lastIndexOf(QUESTION_CLOSE);
  if (start === -1 || end < start) return { question: content.trim(), context: "" };
  return {
    question: content.slice(start + QUESTION_OPEN.length, end).trim(),
    context: content.slice(0, start).trim(),
  };
}
