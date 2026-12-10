/**
 * An error that is safe to show to the client. Anything that is not an
 * HttpError is treated as an internal error and its message is hidden.
 */
export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code?: string,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export const badRequest = (message: string, code?: string) =>
  new HttpError(400, message, code);
export const unauthorized = (message = "You need to sign in.") =>
  new HttpError(401, message, "unauthorized");
export const forbidden = (message = "You don't have access to this.") =>
  new HttpError(403, message, "forbidden");
export const notFound = (message = "Not found.") =>
  new HttpError(404, message, "not_found");
export const conflict = (message: string, code?: string) =>
  new HttpError(409, message, code);
