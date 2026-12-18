import { NextRequest, NextResponse } from "next/server";
import { nanoid } from "nanoid";
import type { Prisma } from "@/app/generated/prisma/client";

import {
  parseDiagramPatch,
  toDiagramDTO,
  type DiagramRow,
} from "@/lib/diagrams";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";

interface RouteParams {
  params: Promise<{ id: string }>;
}

function unauthorized() {
  return NextResponse.json({ error: "No autorizado" }, { status: 401 });
}

function notFound() {
  return NextResponse.json({ error: "Diagrama no encontrado" }, { status: 404 });
}

async function findOwned(userId: string, id: string): Promise<DiagramRow | null> {
  const row = await prisma.diagram.findUnique({ where: { id } });
  if (!row || row.userId !== userId) return null;
  return row;
}

export async function GET(_request: NextRequest, { params }: RouteParams) {
  const session = await getSession();
  if (!session?.user) return unauthorized();

  const { id } = await params;
  const row = await findOwned(session.user.id, id);
  if (!row) return notFound();

  return NextResponse.json(toDiagramDTO(row));
}

export async function PATCH(request: NextRequest, { params }: RouteParams) {
  const session = await getSession();
  if (!session?.user) return unauthorized();

  const { id } = await params;
  const row = await findOwned(session.user.id, id);
  if (!row) return notFound();

  const patch = parseDiagramPatch(await request.json().catch(() => null));
  if (!patch) {
    return NextResponse.json({ error: "Cambios inválidos" }, { status: 400 });
  }

  if (
    patch.expectedUpdatedAt &&
    patch.expectedUpdatedAt !== row.updatedAt.toISOString()
  ) {
    return NextResponse.json(
      {
        error: "Conflicto de versión",
        code: "CONFLICT",
        updatedAt: row.updatedAt.toISOString(),
      },
      { status: 409 },
    );
  }

  const data: {
    name?: string;
    nodes?: Prisma.InputJsonValue;
    edges?: Prisma.InputJsonValue;
    isPublic?: boolean;
    shareId?: string | null;
  } = {};

  if (patch.name !== undefined) data.name = patch.name;
  if (patch.nodes !== undefined) {
    data.nodes = patch.nodes as unknown as Prisma.InputJsonValue;
  }
  if (patch.edges !== undefined) {
    data.edges = patch.edges as unknown as Prisma.InputJsonValue;
  }
  if (patch.isPublic !== undefined) {
    data.isPublic = patch.isPublic;
    data.shareId = patch.isPublic ? row.shareId ?? nanoid(16) : null;
  }

  const updated = await prisma.diagram.update({
    where: { id: row.id },
    data,
  });

  return NextResponse.json(toDiagramDTO(updated));
}

export async function DELETE(_request: NextRequest, { params }: RouteParams) {
  const session = await getSession();
  if (!session?.user) return unauthorized();

  const { id } = await params;
  const row = await findOwned(session.user.id, id);
  if (!row) return notFound();

  await prisma.diagram.delete({ where: { id: row.id } });

  return NextResponse.json({ success: true });
}
