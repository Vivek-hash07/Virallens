import { AlertCircle, CheckCircle2, Clock, Loader2 } from "lucide-react";
import type { DocumentVersion, IngestionStage } from "@/lib/api/documents";
import { Badge } from "../ui/badge";
import { ProgressBar } from "../ui/progress-bar";

const STAGE_LABEL: Record<IngestionStage, string> = {
  parsing: "Reading file",
  chunking: "Splitting into passages",
  embedding: "Indexing for search",
  summarizing: "Writing overview",
  finalizing: "Finishing up",
};

const STAGE_ORDER: IngestionStage[] = [
  "parsing",
  "chunking",
  "embedding",
  "summarizing",
  "finalizing",
];

/** Rough progress through the pipeline, for the progress bar. */
function stageProgress(stage: IngestionStage | null): number {
  if (!stage) return 0.05;
  return (STAGE_ORDER.indexOf(stage) + 0.5) / STAGE_ORDER.length;
}

export function StatusBadge({ version }: { version: DocumentVersion }) {
  switch (version.status) {
    case "ready":
      return (
        <Badge tone="success">
          <CheckCircle2 className="size-3" /> Ready
        </Badge>
      );
    case "queued":
      return (
        <Badge tone="neutral">
          <Clock className="size-3" /> Queued
        </Badge>
      );
    case "processing":
      return (
        <Badge tone="info">
          <Loader2 className="size-3 animate-spin" /> Processing
        </Badge>
      );
    case "failed":
      return (
        <Badge tone="danger">
          <AlertCircle className="size-3" /> Failed
        </Badge>
      );
    case "superseded":
      return <Badge tone="neutral">Replaced</Badge>;
  }
}

/** Progress line shown while a version is queued or processing. */
export function ProcessingProgress({ version }: { version: DocumentVersion }) {
  const label =
    version.status === "queued"
      ? "Waiting to start…"
      : version.stage
        ? `${STAGE_LABEL[version.stage]}…`
        : "Starting…";

  return (
    <div className="space-y-1.5">
      <div className="text-xs text-zinc-500 dark:text-zinc-400">{label}</div>
      <ProgressBar
        value={version.status === "queued" ? undefined : stageProgress(version.stage)}
      />
    </div>
  );
}
