import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { Logo } from "@/components/Logo";
import { ReadOnlyDiagram } from "@/features/canvas/ReadOnlyDiagram";
import { toDiagramDTO } from "@/lib/diagrams";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Diagrama compartido · Diagro DB",
};

interface PageProps {
  params: Promise<{ shareId: string }>;
}

function ShareFallback() {
  return (
    <div className="flex h-dvh w-full items-center justify-center bg-background text-sm text-muted">
      Cargando diagrama…
    </div>
  );
}

export default function SharePage({ params }: PageProps) {
  return (
    <Suspense fallback={<ShareFallback />}>
      <ShareLoader params={params} />
    </Suspense>
  );
}

async function ShareLoader({ params }: PageProps) {
  const { shareId } = await params;

  const row = await prisma.diagram.findFirst({
    where: { shareId, isPublic: true },
  });

  if (!row) notFound();

  const diagram = toDiagramDTO(row);

  return (
    <div className="flex h-dvh flex-col bg-background">
      <header className="flex items-center gap-3 border-b border-line px-4 py-3">
        <Link href="/" aria-label="Ir al lienzo">
          <Logo />
        </Link>
        <div className="min-w-0">
          <h1 className="truncate text-sm font-semibold text-foreground">
            {diagram.name}
          </h1>
          <p className="text-[11px] text-faint">Vista de solo lectura</p>
        </div>
        <Link
          href="/"
          className="ml-auto flex h-9 items-center rounded-lg bg-accent px-3 text-xs font-medium text-white transition-colors hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          Abrir Diagro DB
        </Link>
      </header>

      <main className="min-h-0 flex-1">
        <ReadOnlyDiagram diagram={diagram} />
      </main>
    </div>
  );
}
