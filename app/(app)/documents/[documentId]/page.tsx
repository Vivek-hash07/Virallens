import type { Metadata } from "next";
import { Suspense } from "react";
import { DocumentReader } from "@/components/documents/reader/document-reader";

export const metadata: Metadata = { title: "Document" };

export default function DocumentPage() {
  return (
    // DocumentReader reads the route params, ?page=, ?q= and ?v= on the client.
    <Suspense>
      <DocumentReader />
    </Suspense>
  );
}
