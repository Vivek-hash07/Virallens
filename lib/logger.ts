/**
 * Minimal browser-side logger. In development it writes to the console. In
 * production it only keeps warnings and errors. Pass IDs (requestId, userId),
 * never document text or credentials.
 */
const isDev = process.env.NODE_ENV !== "production";

type Fields = Record<string, unknown>;

export const clientLogger = {
  debug(message: string, fields?: Fields) {
    if (isDev) console.debug(`[app] ${message}`, fields ?? "");
  },
  info(message: string, fields?: Fields) {
    if (isDev) console.info(`[app] ${message}`, fields ?? "");
  },
  warn(message: string, fields?: Fields) {
    console.warn(`[app] ${message}`, fields ?? "");
  },
  error(message: string, fields?: Fields) {
    console.error(`[app] ${message}`, fields ?? "");
  },
};
