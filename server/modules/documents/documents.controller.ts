import type { Request, Response } from "express";
import { validate } from "../../lib/validate";
import { documentIdParamSchema } from "./documents.schemas";
import * as documentsService from "./documents.service";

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
