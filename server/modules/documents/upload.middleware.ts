import type { NextFunction, Request, Response } from "express";
import multer from "multer";
import { env } from "../../config/env";
import { HttpError, badRequest } from "../../lib/http-error";

/**
 * multer, configured for a single document per request (form field "file").
 *
 * Files are held in memory: they're capped at MAX_UPLOAD_MB, and the service
 * hashes, validates and writes them to storage itself. One file per request
 * keeps errors per file, and lets the browser show per-file progress.
 */
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.MAX_UPLOAD_MB * 1024 * 1024,
    files: 1,
    fields: 5,
  },
  // Decode non-ASCII filenames (e.g. "Résumé.pdf") as UTF-8, not Latin-1.
  defParamCharset: "utf8",
});

const single = upload.single("file");

export function uploadSingleFile(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  single(req, res, (err: unknown) => {
    if (err instanceof multer.MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") {
        return next(
          new HttpError(
            413,
            `This file is larger than the ${env.MAX_UPLOAD_MB} MB limit.`,
            "file_too_large",
          ),
        );
      }
      return next(badRequest("Upload one file at a time.", "bad_upload"));
    }
    if (err) return next(err);
    if (!req.file) {
      return next(badRequest("Choose a file to upload.", "no_file"));
    }
    next();
  });
}
