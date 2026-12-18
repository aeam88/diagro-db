import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";

import { Dashboard } from "@/features/dashboard/Dashboard";
import { toDiagramDTO } from "@/lib/diagrams";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";

export const metadata: Metadata = {
  title: "Mis diagramas · Diagro DB",
};

function DashboardSkeleton() {
  return (
    <div className="min-h-dvh bg-background">
      <div className="border-b border-line px-4 py-3">
        <div className="mx-auto h-8 w-64 max-w-6xl animate-pulse rounded-lg bg-overlay" />
      </div>
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-4 px-4 py-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 8 }, (_, index) => (
          <div
            key={index}
            className="h-64 animate-pulse rounded-2xl border border-line bg-surface"
          />
        ))}
      </div>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <DashboardLoader />
    </Suspense>
  );
}

async function DashboardLoader() {
  const session = await getSession();
  if (!session?.user) {
    redirect("/login?next=/dashboard");
  }

  const rows = await prisma.diagram.findMany({
    where: { userId: session.user.id },
    orderBy: { updatedAt: "desc" },
  });

  return <Dashboard initialDiagrams={rows.map(toDiagramDTO)} />;
}
