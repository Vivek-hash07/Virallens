import { and, desc, eq, inArray, isNotNull, max, ne, sql } from "drizzle-orm";
import { db } from "../../db/client";
import {
  documents,
  documentVersions,
  type Document,
  type DocumentVersion,
  type NewDocumentVersion,
} from "../../db/schema";

// Functions named "...ForUser" or taking userId are scoped to that user.
// The unscoped ones are for the ingestion worker, which only ever sees ids
// it got from a scoped call.

type VersionInput = Omit<
  NewDocumentVersion,
  "documentId" | "userId" | "versionNumber"
> & { id: string };

export type DocumentWithVersions = Document & { versions: DocumentVersion[] };

export async function listDocumentsWithVersions(
  userId: string,
): Promise<DocumentWithVersions[]> {
  const [docs, versions] = await Promise.all([
    db
      .select()
      .from(documents)
      .where(eq(documents.userId, userId))
      .orderBy(desc(documents.updatedAt)),
    db
      .select()
      .from(documentVersions)
      .where(eq(documentVersions.userId, userId))
      .orderBy(desc(documentVersions.versionNumber)),
  ]);

  const byDocument = new Map<string, DocumentVersion[]>();
  for (const version of versions) {
    const list = byDocument.get(version.documentId) ?? [];
    list.push(version);
    byDocument.set(version.documentId, list);
  }
  return docs.map((doc) => ({ ...doc, versions: byDocument.get(doc.id) ?? [] }));
}

export async function findDocumentWithVersions(
  userId: string,
  documentId: string,
): Promise<DocumentWithVersions | undefined> {
  const [doc] = await db
    .select()
    .from(documents)
    .where(and(eq(documents.id, documentId), eq(documents.userId, userId)))
    .limit(1);
  if (!doc) return undefined;

  const versions = await db
    .select()
    .from(documentVersions)
    .where(
      and(
        eq(documentVersions.documentId, documentId),
        eq(documentVersions.userId, userId),
      ),
    )
    .orderBy(desc(documentVersions.versionNumber));
  return { ...doc, versions };
}

/**
 * Finds a live version with this exact content: either a document's current
 * version, or one still being processed. Used to stop duplicate uploads.
 */
/**
 * Documents a question may be answered from: the user's documents with a
 * ready current version, optionally limited to a chat's scope. Retrieval
 * filters on exactly these version ids, so superseded or still-processing
 * versions can never be searched.
 */
export async function listSearchableDocuments(
  userId: string,
  scope: string[] | null,
): Promise<Array<{ documentId: string; versionId: string; title: string }>> {
  const conditions = [
    eq(documents.userId, userId),
    isNotNull(documents.currentVersionId),
  ];
  if (scope) {
    if (scope.length === 0) return [];
    conditions.push(inArray(documents.id, scope));
  }
  const rows = await db
    .select({
      documentId: documents.id,
      versionId: documents.currentVersionId,
      title: documents.title,
    })
    .from(documents)
    .where(and(...conditions))
    .orderBy(desc(documents.updatedAt));
  return rows.map((r) => ({ ...r, versionId: r.versionId! }));
}

/** The subset of `documentIds` that exist and belong to the user. */
export async function findOwnedDocumentIds(
  userId: string,
  documentIds: string[],
): Promise<string[]> {
  if (documentIds.length === 0) return [];
  const rows = await db
    .select({ id: documents.id })
    .from(documents)
    .where(and(eq(documents.userId, userId), inArray(documents.id, documentIds)));
  return rows.map((r) => r.id);
}

export async function findLiveVersionByHash(
  userId: string,
  contentHash: string,
): Promise<{ version: DocumentVersion; title: string } | undefined> {
  const [row] = await db
    .select({ version: documentVersions, title: documents.title })
    .from(documentVersions)
    .innerJoin(documents, eq(documents.id, documentVersions.documentId))
    .where(
      and(
        eq(documentVersions.userId, userId),
        eq(documentVersions.contentHash, contentHash),
        sql`(${documents.currentVersionId} = ${documentVersions.id} OR ${documentVersions.status} IN ('queued', 'processing'))`,
      ),
    )
    .limit(1);
  return row;
}

export async function createDocumentWithVersion(
  userId: string,
  title: string,
  version: VersionInput,
): Promise<{ document: Document; version: DocumentVersion }> {
  return db.transaction(async (tx) => {
    const [document] = await tx
      .insert(documents)
      .values({ userId, title })
      .returning();
    const [created] = await tx
      .insert(documentVersions)
      .values({ ...version, documentId: document.id, userId, versionNumber: 1 })
      .returning();
    return { document, version: created };
  });
}

export async function createNextVersion(
  userId: string,
  documentId: string,
  version: VersionInput,
): Promise<DocumentVersion | undefined> {
  return db.transaction(async (tx) => {
    // Lock the document row, so two concurrent uploads can't take the same
    // version number.
    const [doc] = await tx
      .select({ id: documents.id })
      .from(documents)
      .where(and(eq(documents.id, documentId), eq(documents.userId, userId)))
      .for("update");
    if (!doc) return undefined;

    const [{ latest }] = await tx
      .select({ latest: max(documentVersions.versionNumber) })
      .from(documentVersions)
      .where(eq(documentVersions.documentId, documentId));

    const [created] = await tx
      .insert(documentVersions)
      .values({
        ...version,
        documentId,
        userId,
        versionNumber: (latest ?? 0) + 1,
      })
      .returning();

    await tx
      .update(documents)
      .set({ updatedAt: new Date() })
      .where(eq(documents.id, documentId));
    return created;
  });
}

/** Deletes a document (versions cascade). Returns the deleted versions. */
export async function deleteDocument(
  userId: string,
  documentId: string,
): Promise<DocumentVersion[] | undefined> {
  return db.transaction(async (tx) => {
    const versions = await tx
      .select()
      .from(documentVersions)
      .where(
        and(
          eq(documentVersions.documentId, documentId),
          eq(documentVersions.userId, userId),
        ),
      );
    const deleted = await tx
      .delete(documents)
      .where(and(eq(documents.id, documentId), eq(documents.userId, userId)))
      .returning({ id: documents.id });
    return deleted.length > 0 ? versions : undefined;
  });
}

// ---------------------------------------------------------------------------
// Ingestion worker
// ---------------------------------------------------------------------------

export async function findVersion(
  versionId: string,
): Promise<DocumentVersion | undefined> {
  const [version] = await db
    .select()
    .from(documentVersions)
    .where(eq(documentVersions.id, versionId))
    .limit(1);
  return version;
}

export async function findDocumentTitle(
  documentId: string,
): Promise<string | undefined> {
  const [doc] = await db
    .select({ title: documents.title })
    .from(documents)
    .where(eq(documents.id, documentId))
    .limit(1);
  return doc?.title;
}

export async function updateVersion(
  versionId: string,
  patch: Partial<NewDocumentVersion>,
): Promise<boolean> {
  const updated = await db
    .update(documentVersions)
    .set(patch)
    .where(eq(documentVersions.id, versionId))
    .returning({ id: documentVersions.id });
  return updated.length > 0;
}

/** Versions left queued or processing, e.g. by a server restart. */
export async function listUnfinishedVersionIds(): Promise<string[]> {
  const rows = await db
    .select({ id: documentVersions.id })
    .from(documentVersions)
    .where(inArray(documentVersions.status, ["queued", "processing"]))
    .orderBy(documentVersions.createdAt);
  return rows.map((r) => r.id);
}

export type PromotionResult =
  | { outcome: "promoted"; superseded: DocumentVersion | null }
  | { outcome: "stale" }
  | { outcome: "gone" };

/**
 * Marks a fully ingested version ready, and makes it the document's current
 * version unless a newer version is already current (versions can finish
 * out of order). Returns the version it replaced, so the caller can delete
 * that version's chunks and file.
 */
export async function promoteVersion(
  versionId: string,
  readyPatch: Partial<NewDocumentVersion>,
): Promise<PromotionResult> {
  return db.transaction(async (tx) => {
    const [version] = await tx
      .select()
      .from(documentVersions)
      .where(eq(documentVersions.id, versionId))
      .limit(1);
    if (!version) return { outcome: "gone" };

    const [doc] = await tx
      .select()
      .from(documents)
      .where(eq(documents.id, version.documentId))
      .for("update");
    if (!doc) return { outcome: "gone" };

    let current: DocumentVersion | undefined;
    if (doc.currentVersionId) {
      [current] = await tx
        .select()
        .from(documentVersions)
        .where(eq(documentVersions.id, doc.currentVersionId))
        .limit(1);
    }

    if (current && current.versionNumber > version.versionNumber) {
      await tx
        .update(documentVersions)
        .set({ ...readyPatch, status: "superseded", stage: null })
        .where(eq(documentVersions.id, versionId));
      return { outcome: "stale" };
    }

    await tx
      .update(documentVersions)
      .set({ ...readyPatch, status: "ready", stage: null, error: null })
      .where(eq(documentVersions.id, versionId));
    await tx
      .update(documents)
      .set({ currentVersionId: versionId })
      .where(eq(documents.id, doc.id));

    if (current && current.id !== versionId) {
      await tx
        .update(documentVersions)
        .set({ status: "superseded", storagePath: null })
        .where(
          and(
            eq(documentVersions.id, current.id),
            ne(documentVersions.status, "superseded"),
          ),
        );
      return { outcome: "promoted", superseded: current };
    }
    return { outcome: "promoted", superseded: null };
  });
}
