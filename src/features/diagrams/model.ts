import { nanoid } from "nanoid";

/** Tipos de símbolo de la notación entidad-relación. */
export type NodeKind =
  | "entity"
  | "weakEntity"
  | "attribute"
  | "relationship"
  | "text";

/** Cardinalidad mostrada en los extremos de una conexión. */
export type Cardinality = "1" | "N" | "M" | "0..1" | "1..N" | "0..N";

export type EdgeStyle = "solid" | "dashed" | "double";

/**
 * Variantes de arista. `attribute` conecta una entidad con sus atributos y no
 * muestra cardinalidades; `relationship` (valor por defecto) es una arista ER.
 */
export type EdgeVariant = "attribute" | "relationship";

export interface DiagramNode {
  id: string;
  kind: NodeKind;
  /** Centro del nodo en coordenadas de mundo. */
  x: number;
  y: number;
  width: number;
  height: number;
  label: string;
  /** Tipo de dato (se usa en atributos y columnas). */
  dataType?: string;
  primaryKey: boolean;
  unique: boolean;
  nullable: boolean;
}

export interface DiagramEdge {
  id: string;
  from: string;
  to: string;
  fromCardinality?: Cardinality;
  toCardinality?: Cardinality;
  label?: string;
  style: EdgeStyle;
  variant?: EdgeVariant;
}

export interface Diagram {
  id: string;
  name: string;
  nodes: DiagramNode[];
  edges: DiagramEdge[];
  createdAt: string;
  updatedAt: string;
}

const NODE_DEFAULTS: Record<
  NodeKind,
  { width: number; height: number; label: string }
> = {
  entity: { width: 190, height: 76, label: "Entidad" },
  weakEntity: { width: 190, height: 76, label: "Entidad débil" },
  attribute: { width: 150, height: 56, label: "Atributo" },
  relationship: { width: 150, height: 84, label: "Relación" },
  text: { width: 140, height: 40, label: "Texto" },
};

function now() {
  return new Date().toISOString();
}

export function createDiagram(name = "Diagrama sin título"): Diagram {
  return {
    id: nanoid(12),
    name,
    nodes: [],
    edges: [],
    createdAt: now(),
    updatedAt: now(),
  };
}

export function createNode(
  partial: Partial<DiagramNode> & { kind: NodeKind },
): DiagramNode {
  const defaults = NODE_DEFAULTS[partial.kind];
  return {
    id: partial.id ?? nanoid(10),
    kind: partial.kind,
    x: partial.x ?? 0,
    y: partial.y ?? 0,
    width: partial.width ?? defaults.width,
    height: partial.height ?? defaults.height,
    label: partial.label ?? defaults.label,
    dataType: partial.dataType,
    primaryKey: partial.primaryKey ?? false,
    unique: partial.unique ?? false,
    nullable: partial.nullable ?? false,
  };
}

export function createEdge(
  partial: Partial<DiagramEdge> & { from: string; to: string },
): DiagramEdge {
  return {
    id: partial.id ?? nanoid(10),
    from: partial.from,
    to: partial.to,
    fromCardinality: partial.fromCardinality,
    toCardinality: partial.toCardinality,
    label: partial.label,
    style: partial.style ?? "solid",
    variant: partial.variant,
  };
}

/** Límites del nodo en coordenadas de mundo (su centro es x, y). */
export function getNodeBounds(node: DiagramNode) {
  return {
    left: node.x - node.width / 2,
    top: node.y - node.height / 2,
    right: node.x + node.width / 2,
    bottom: node.y + node.height / 2,
  };
}

/** Devuelve una copia del diagrama con updatedAt refrescado. */
export function touch(diagram: Diagram): Diagram {
  return { ...diagram, updatedAt: now() };
}
