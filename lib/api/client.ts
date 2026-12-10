import { clientLogger } from "../logger";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code?: string,
    public readonly fieldErrors: Record<string, string> = {},
    /** Matches the server's log lines for this request (X-Request-Id). */
    public readonly requestId?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type ErrorBody = {
  error?: {
    message?: string;
    code?: string;
    fieldErrors?: Record<string, string>;
  };
};

/**
 * Thin fetch wrapper for our Express API. Sends the session cookie, parses
 * JSON, and turns error responses into ApiError.
 */
export async function apiFetch<T>(
  path: string,
  init: RequestInit & { json?: unknown } = {},
): Promise<T> {
  const { json, headers, ...rest } = init;

  let response: Response;
  try {
    response = await fetch(path, {
      credentials: "same-origin",
      ...rest,
      headers: {
        Accept: "application/json",
        ...(json !== undefined && { "Content-Type": "application/json" }),
        ...headers,
      },
      body: json !== undefined ? JSON.stringify(json) : rest.body,
    });
  } catch (err) {
    clientLogger.error("network error", { path, err });
    throw new ApiError(0, "Can't reach the server. Check your connection.");
  }

  if (response.status === 204) return undefined as T;

  const body: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const error = (body as ErrorBody | null)?.error;
    const requestId = response.headers.get("x-request-id") ?? undefined;
    const fields = {
      path,
      status: response.status,
      code: error?.code,
      requestId,
    };
    // 5xx is our bug: always log it. 4xx is usually user input: dev only.
    if (response.status >= 500) clientLogger.error("API request failed", fields);
    else clientLogger.debug("API request rejected", fields);

    throw new ApiError(
      response.status,
      error?.message ?? "Something went wrong. Please try again.",
      error?.code,
      error?.fieldErrors,
      requestId,
    );
  }

  return body as T;
}
