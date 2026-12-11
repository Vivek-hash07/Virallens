import { Annotation, END, START, StateGraph } from "@langchain/langgraph";
import type { FileType, IngestionStage } from "../../db/schema";
import { getLogger } from "../../lib/logger";
import * as documentsRepo from "../documents/documents.repository";
import { deleteFile, loadFile } from "../storage/file-storage";
import { chunkDocument, type Chunk } from "./chunker";
import { deleteVersionChunks, indexChunks } from "./chunk-index";
import { IngestionError, parseDocument, type ParsedDocument } from "./parsers";
import { summarizeDocument } from "./summarizer";
import type { DocumentOverview } from "./summarizer.llm-schemas";

/** Thrown when the version was deleted while it was being processed. */
export class VersionGoneError extends Error {
  constructor(versionId: string) {
    super(`Version ${versionId} no longer exists`);
    this.name = "VersionGoneError";
  }
}

// Documents larger than this many chunks (~1,500 pages) are rejected to keep
// embedding cost and time bounded.
const MAX_CHUNKS = 6000;

const IngestionState = Annotation.Root({
  // Input
  versionId: Annotation<string>,
  userId: Annotation<string>,
  documentId: Annotation<string>,
  documentTitle: Annotation<string>,
  fileName: Annotation<string>,
  fileType: Annotation<FileType>,
  storagePath: Annotation<string>,
  // Produced by nodes
  parsed: Annotation<ParsedDocument | null>,
  chunks: Annotation<Chunk[]>,
  chunkCount: Annotation<number>,
  overview: Annotation<DocumentOverview | null>,
});

export type IngestionInput = Pick<
  typeof IngestionState.State,
  | "versionId"
  | "userId"
  | "documentId"
  | "documentTitle"
  | "fileName"
  | "fileType"
  | "storagePath"
>;

type State = typeof IngestionState.State;

const log = () => getLogger("ingestion");

async function enterStage(state: State, stage: IngestionStage) {
  const exists = await documentsRepo.updateVersion(state.versionId, { stage });
  if (!exists) throw new VersionGoneError(state.versionId);
  log().debug({ versionId: state.versionId, stage }, "ingestion stage");
}

// ---------------------------------------------------------------------------
// Nodes
// ---------------------------------------------------------------------------

async function parse(state: State): Promise<Partial<State>> {
  await enterStage(state, "parsing");
  const startedAt = Date.now();
  const data = await loadFile(state.storagePath);
  const parsed = await parseDocument(state.fileType, data);
  log().info(
    {
      versionId: state.versionId,
      fileType: state.fileType,
      pages: parsed.pageCount,
      sections: parsed.sections.length,
      ms: Date.now() - startedAt,
    },
    "document parsed",
  );
  return { parsed };
}

async function chunk(state: State): Promise<Partial<State>> {
  await enterStage(state, "chunking");
  const chunks = await chunkDocument(state.parsed!, state.documentTitle);
  if (chunks.length === 0) {
    throw new IngestionError("We couldn't find any text to index in this file.");
  }
  if (chunks.length > MAX_CHUNKS) {
    throw new IngestionError(
      "This document is too large to index. Split it into smaller files and upload those.",
    );
  }
  log().info(
    { versionId: state.versionId, chunks: chunks.length },
    "document chunked",
  );
  return { chunks };
}

async function embedAndStore(state: State): Promise<Partial<State>> {
  await enterStage(state, "embedding");
  const startedAt = Date.now();
  // Start clean, so a retry after a partial failure leaves no stale chunks.
  await deleteVersionChunks(state.userId, state.versionId);
  const chunkCount = await indexChunks({
    userId: state.userId,
    documentId: state.documentId,
    versionId: state.versionId,
    documentTitle: state.documentTitle,
    fileName: state.fileName,
    chunks: state.chunks,
  });
  log().info(
    { versionId: state.versionId, chunks: chunkCount, ms: Date.now() - startedAt },
    "chunks embedded and stored",
  );
  return { chunkCount };
}

async function summarize(state: State): Promise<Partial<State>> {
  await enterStage(state, "summarizing");
  const startedAt = Date.now();
  try {
    const overview = await summarizeDocument(state.documentTitle, state.parsed!);
    log().info(
      { versionId: state.versionId, ms: Date.now() - startedAt },
      "document summarized",
    );
    return { overview };
  } catch (err) {
    // The overview is a convenience. The document is still searchable without it.
    log().warn(
      { err, versionId: state.versionId },
      "summary failed, continuing without one",
    );
    return { overview: null };
  }
}

async function finalize(state: State): Promise<Partial<State>> {
  await enterStage(state, "finalizing");
  const parsed = state.parsed!;
  const result = await documentsRepo.promoteVersion(state.versionId, {
    pageCount: parsed.pageCount,
    chunkCount: state.chunkCount,
    charCount: parsed.sections.reduce((sum, s) => sum + s.text.length, 0),
    summary: state.overview?.summary ?? null,
    keyTopics: state.overview?.keyTopics ?? null,
    suggestedQuestions: state.overview?.suggestedQuestions ?? null,
    processedAt: new Date(),
  });

  if (result.outcome === "gone") throw new VersionGoneError(state.versionId);

  if (result.outcome === "stale") {
    // A newer version became current while we were working. This one must
    // never be searchable.
    await deleteVersionChunks(state.userId, state.versionId);
    await deleteFile(state.storagePath);
    await documentsRepo.updateVersion(state.versionId, { storagePath: null });
    log().info(
      { versionId: state.versionId },
      "version finished after a newer one, marked superseded",
    );
    return {};
  }

  if (result.superseded) {
    // Latest version only: remove the previous version's chunks and file.
    const old = result.superseded;
    await deleteVersionChunks(state.userId, old.id);
    if (old.storagePath) await deleteFile(old.storagePath);
    log().info(
      {
        documentId: state.documentId,
        versionId: state.versionId,
        supersededVersionId: old.id,
      },
      "new version is current, previous version removed from search",
    );
  }
  return {};
}

// ---------------------------------------------------------------------------
// Graph
// ---------------------------------------------------------------------------

export const ingestionGraph = new StateGraph(IngestionState)
  .addNode("parse", parse)
  .addNode("chunk", chunk)
  .addNode("embed_and_store", embedAndStore)
  .addNode("summarize", summarize)
  .addNode("finalize", finalize)
  .addEdge(START, "parse")
  .addEdge("parse", "chunk")
  .addEdge("chunk", "embed_and_store")
  .addEdge("embed_and_store", "summarize")
  .addEdge("summarize", "finalize")
  .addEdge("finalize", END)
  .compile();
