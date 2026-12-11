import { Router } from "express";
import { requireAuth } from "../../middleware/require-auth";
import * as controller from "./documents.controller";
import { uploadSingleFile } from "./upload.middleware";

export const documentsRouter = Router();

documentsRouter.use(requireAuth);

documentsRouter.get("/", controller.list);
// Multipart (field "file"): the one exception to the JSON-only API.
documentsRouter.post("/", uploadSingleFile, controller.upload);
documentsRouter.get("/:documentId", controller.get);
// Reader view: parsed text of the current version, and the original file.
documentsRouter.get("/:documentId/content", controller.content);
documentsRouter.get("/:documentId/file", controller.file);
documentsRouter.post(
  "/:documentId/versions",
  uploadSingleFile,
  controller.uploadVersion,
);
documentsRouter.post("/:documentId/retry", controller.retry);
documentsRouter.delete("/:documentId", controller.remove);
