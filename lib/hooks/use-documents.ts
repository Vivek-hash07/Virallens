"use client";

import useSWR from "swr";
import {
  DOCUMENTS_KEY,
  isProcessing,
  listDocuments,
  type LibraryDocument,
} from "../api/documents";

const POLL_WHILE_PROCESSING_MS = 2000;

/**
 * The user's document library. Polls every 2s while any document is still
 * being processed, so statuses update live, and stops when all are settled.
 */
export function useDocuments() {
  const { data, error, isLoading, mutate } = useSWR<LibraryDocument[]>(
    DOCUMENTS_KEY,
    listDocuments,
    {
      refreshInterval: (docs) =>
        docs?.some(isProcessing) ? POLL_WHILE_PROCESSING_MS : 0,
    },
  );

  return {
    documents: data ?? [],
    isLoading,
    error: error as Error | undefined,
    refresh: mutate,
  };
}
