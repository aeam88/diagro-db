import type { Prisma } from "@/app/generated/prisma/client";

import type {
  Cardinality,
  Diagram,
  DiagramEdge,
  DiagramNode,
  EdgeStyle,
  NodeKind,
} from "@/features/diagrams/model";

export interface DiagramRow {
  id: string;
  name: string;
  nodes: Prisma.JsonValue;
  edges: Prisma.JsonValue;
  userId: string;
  isPublic: boolean;
  shareId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export function toDiagramDTO(row: DiagramRow): Diagram {
  return {
    id: row.id,
    name: row.name,
    nodes: row.nodes as unknown as DiagramNode[],
    edges: row.edges as unknown as DiagramEdge[],
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    isPublic: row.isPublic,
    shareId: row.shareId,
  };
}

const NODE_KINDS = new Set<NodeKind>([
  "entity",
  "weakEntity",
  "attribute",
  "relationship",
  "text",
]);
const EDGE_STYLES = new Set<EdgeStyle>(["solid", "dashed", "double"]);
const CARDINALITIES = new Set<Cardinality>([
  "1",
  "N",
  "M",
  "0..1",
  "1..N",
  "0..N",
]);

function isNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export function isDiagramNode(value: unknown): value is DiagramNode {
  if (!value || typeof value !== "object") return false;
  const node = value as Record<string, unknown>;
  return (
    typeof node.id === "string" &&
    typeof node.kind === "string" &&
    NODE_KINDS.has(node.kind as NodeKind) &&
    isNumber(node.x) &&
    isNumber(node.y) &&
    isNumber(node.width) &&
    isNumber(node.height) &&
    typeof node.label === "string"
  );
}

export function isDiagramEdge(value: unknown): value is DiagramEdge {
  if (!value || typeof value !== "object") return false;
  const edge = value as Record<string, unknown>;

  const fromOk = typeof edge.from === "string";
  const toOk = typeof edge.to === "string";
  const styleOk =
    typeof edge.style === "string" &&
    EDGE_STYLES.has(edge.style as EdgeStyle);
  const fromCardinalityOk =
    edge.fromCardinality == null ||
    (typeof edge.fromCardinality === "string" &&
      CARDINALITIES.has(edge.fromCardinality as Cardinality));
  const toCardinalityOk =
    edge.toCardinality == null ||
    (typeof edge.toCardinality === "string" &&
      CARDINALITIES.has(edge.toCardinality as Cardinality));
  const labelOk = edge.label == null || typeof edge.label === "string";
  const variantOk =
    edge.variant == null ||
    edge.variant === "attribute" ||
    edge.variant === "relationship";

  return (
    fromOk &&
    toOk &&
    styleOk &&
    variantOk &&
    fromCardinalityOk &&
    toCardinalityOk &&
    labelOk
  );
}

export function isDiagramNodeList(value: unknown): value is DiagramNode[] {
  return Array.isArray(value) && value.every(isDiagramNode);
}

export function isDiagramEdgeList(value: unknown): value is DiagramEdge[] {
  return Array.isArray(value) && value.every(isDiagramEdge);
}

export interface DiagramPatchBody {
  name?: string;
  nodes?: DiagramNode[];
  edges?: DiagramEdge[];
  isPublic?: boolean;
  expectedUpdatedAt?: string;
}

export function parseDiagramPatch(value: unknown): DiagramPatchBody | null {
  if (!value || typeof value !== "object") return null;
  const body = value as Record<string, unknown>;
  const patch: DiagramPatchBody = {};

  if ("name" in body) {
    if (typeof body.name !== "string") return null;
    const name = body.name.trim();
    if (name.length === 0 || name.length > 120) return null;
    patch.name = name;
  }

  if ("nodes" in body) {
    if (!isDiagramNodeList(body.nodes)) return null;
    patch.nodes = body.nodes;
  }

  if ("edges" in body) {
    if (!isDiagramEdgeList(body.edges)) return null;
    patch.edges = body.edges;
  }

  if ("isPublic" in body) {
    if (typeof body.isPublic !== "boolean") return null;
    patch.isPublic = body.isPublic;
  }

  if ("expectedUpdatedAt" in body) {
    if (typeof body.expectedUpdatedAt !== "string") return null;
    patch.expectedUpdatedAt = body.expectedUpdatedAt;
  }

  if (Object.keys(patch).length === 0) return null;

  return patch;
}
