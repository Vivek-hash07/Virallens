import type { Metadata } from "next";
import { Suspense } from "react";
import { DashboardScreen } from "@/components/dashboard/dashboard-screen";

export const metadata: Metadata = { title: "Documents" };

export default function DashboardPage() {
  return (
    // DashboardScreen reads ?doc= on the client.
    <Suspense>
      <DashboardScreen />
    </Suspense>
  );
}
