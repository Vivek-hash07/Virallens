import { clientLogger } from "../logger";
import { ApiError } from "./client";

type ServerEvent = { event: string; data: unknown };

/**
 * POSTs JSON and returns the response for reading as Server-Sent Events.
 * EventSource only supports GET, so this uses fetch. Errors before the
 * stream starts (validation, auth, rate limits) come back as normal JSON and
 * are thrown as ApiError.
 */
export async function openEventStream(path: string, body: unknown): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(path, {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "Can't reach the server. Check your connection.");
  }

  if (!response.ok || !response.body) {
    const json = (await response.json().catch(() => null)) as {
      error?: { message?: string; code?: string; fieldErrors?: Record<string, string> };
    } | null;
    const requestId = response.headers.get("x-request-id") ?? undefined;
    if (response.status >= 500) clientLogger.error("stream request failed", { path, requestId });
    throw new ApiError(
      response.status,
      json?.error?.message ?? "Something went wrong. Please try again.",
      json?.error?.code,
      json?.error?.fieldErrors,
      requestId,
    );
  }
  return response;
}

/** Parses an SSE body into { event, data } records (data is JSON). */
export async function* readEventStream(response: Response): AsyncGenerator<ServerEvent> {
  const reader = response.body!.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += value;

    let boundary: number;
    while ((boundary = buffer.indexOf("\n\n")) !== -1) {
      const block = buffer.slice(0, boundary);
      buffer = buffer.slice(boundary + 2);

      let event = "message";
      const dataLines: string[] = [];
      for (const line of block.split("\n")) {
        if (line.startsWith(":")) continue; // keep-alive comment
        if (line.startsWith("event:")) event = line.slice(6).trim();
        else if (line.startsWith("data:")) dataLines.push(line.slice(5).trimStart());
      }
      if (dataLines.length === 0) continue;
      try {
        yield { event, data: JSON.parse(dataLines.join("\n")) };
      } catch {
        clientLogger.warn("malformed server event", { event });
      }
    }
  }
}
