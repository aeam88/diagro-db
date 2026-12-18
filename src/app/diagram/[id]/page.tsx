import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { Loader2 } from "lucide-react";

import { CanvasPage } from "@/features/canvas/CanvasPage";
import { toDiagramDTO } from "@/lib/diagrams";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";

interface PageProps {
  params: Promise<{ id: string }>;
}

function EditorFallback() {
  return (
    <div className="flex h-dvh w-full items-center justify-center bg-background text-muted">
      <Loader2 className="h-5 w-5 animate-spin" />
    </div>
  );
}

export default function DiagramPage({ params }: PageProps) {
  return (
    <Suspense fallback={<EditorFallback />}>
      <DiagramLoader params={params} />
    </Suspense>
  );
}

async function DiagramLoader({ params }: PageProps) {
  const session = await getSession();
  if (!session?.user) {
    redirect("/login?next=/diagram");
  }

  const { id } = await params;
  const row = await prisma.diagram.findUnique({ where: { id } });

  if (!row || row.userId !== session.user.id) {
    notFound();
  }

  return <CanvasPage initialDiagram={toDiagramDTO(row)} />;
}
