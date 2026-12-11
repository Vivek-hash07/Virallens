import type { Request, Response } from "express";
import { validate } from "../../lib/validate";
import { documentIdParamSchema } from "./documents.schemas";
import * as documentsService from "./documents.service";
import { getDocumentContent, getOriginalFile } from "./document-content.service";

function uploadedFile(req: Request) {
  // uploadSingleFile guarantees req.file is set.
  const file = req.file!;
  return { originalName: file.originalname, buffer: file.buffer };
}

export async function list(req: Request, res: Response) {
  const documents = await documentsService.listDocuments(req.user!.id);
  res.json({ documents });
}

export async function get(req: Request, res: Response) {
  const { documentId } = validate(documentIdParamSchema, req.params);
  const document = await documentsService.getDocument(req.user!.id, documentId);
  res.json({ document });
}

export async function upload(req: Request, res: Response) {
  const document = await documentsService.uploadDocument(
    req.user!.id,
    uploadedFile(req),
  );
  res.status(201).json({ document });
}

export async function uploadVersion(req: Request, res: Response) {
  const { documentId } = validate(documentIdParamSchema, req.params);
  const document = await documentsService.uploadNewVersion(
    req.user!.id,
    documentId,
    uploadedFile(req),
  );
  res.status(201).json({ document });
}

export async function retry(req: Request, res: Response) {
  const { documentId } = validate(documentIdParamSchema, req.params);
  const document = await documentsService.retryIngestion(
    req.user!.id,
    documentId,
  );
  res.json({ document });
}

export async function remove(req: Request, res: Response) {
  const { documentId } = validate(documentIdParamSchema, req.params);
  await documentsService.deleteDocument(req.user!.id, documentId);
  res.status(204).end();
}

export async function content(req: Request, res: Response) {
  const { documentId } = validate(documentIdParamSchema, req.params);
  const result = await getDocumentContent(req.user!.id, documentId);
  res.setHeader("Cache-Control", "private, no-store");
  res.json({ content: result });
}

/** Streams the original upload, shown inline (the browser's PDF viewer). */
export async function file(req: Request, res: Response) {
  const { documentId } = validate(documentIdParamSchema, req.params);
  const original = await getOriginalFile(req.user!.id, documentId);
  res.setHeader("Content-Type", original.mimeType);
  res.setHeader(
    "Content-Disposition",
    `inline; filename*=UTF-8''${encodeURIComponent(original.fileName)}`,
  );
  res.setHeader("Cache-Control", "private, no-store");
  // User content: only ever served as PDF, DOCX or text/plain, and never
  // sniffed into HTML. (No CSP sandbox here: Chrome refuses to render PDFs
  // under one.)
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.send(original.data);
}
