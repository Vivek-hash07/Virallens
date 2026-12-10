import type { z } from "zod";
import { HttpError } from "./http-error";

export class ValidationError extends HttpError {
  constructor(
    message: string,
    public readonly fieldErrors: Record<string, string>,
  ) {
    super(400, message, "validation_error");
    this.name = "ValidationError";
  }
}

/** Parses input with a zod schema or throws a 400 with per-field messages. */
export function validate<T extends z.ZodType>(
  schema: T,
  input: unknown,
): z.infer<T> {
  const result = schema.safeParse(input);
  if (result.success) return result.data;

  const fieldErrors: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const key = issue.path.join(".") || "_";
    fieldErrors[key] ??= issue.message;
  }
  const first = result.error.issues[0]?.message ?? "Invalid request.";
  throw new ValidationError(first, fieldErrors);
}
