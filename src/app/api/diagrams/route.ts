import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@/app/generated/prisma/client";

import { isDiagramEdgeList, isDiagramNodeList, toDiagramDTO } from "@/lib/diagrams";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";

function unauthorized() {
  return NextResponse.json({ error: "No autorizado" }, { status: 401 });
}

function badRequest(message: string) {
  return NextResponse.json({ error: message }, { status: 400 });
}

export async function GET() {
  const session = await getSession();
  if (!session?.user) return unauthorized();

  const rows = await prisma.diagram.findMany({
    where: { userId: session.user.id },
    orderBy: { updatedAt: "desc" },
  });

  return NextResponse.json(rows.map(toDiagramDTO));
}

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session?.user) return unauthorized();

  const body = (await request.json().catch(() => null)) as
    | Record<string, unknown>
    | null;
  if (!body) return badRequest("Cuerpo inválido");

  const name =
    typeof body.name === "string" && body.name.trim()
      ? body.name.trim().slice(0, 120)
      : "Diagrama sin título";

  const nodes = body.nodes === undefined ? [] : body.nodes;
  const edges = body.edges === undefined ? [] : body.edges;

  if (!isDiagramNodeList(nodes) || !isDiagramEdgeList(edges)) {
    return badRequest("Datos de diagrama inválidos");
  }

  const row = await prisma.diagram.create({
    data: {
      name,
      nodes: nodes as unknown as Prisma.InputJsonValue,
      edges: edges as unknown as Prisma.InputJsonValue,
      userId: session.user.id,
    },
  });

  return NextResponse.json(toDiagramDTO(row), { status: 201 });
}
