import type { Cardinality, Diagram, DiagramNode } from "@/features/diagrams/model";

import type {
  RelationCardinality,
  SchemaAttribute,
  SchemaEnum,
  SchemaModel,
  SchemaRelation,
} from "./model";

export interface ExtractResult {
  model: SchemaModel;
  warnings: string[];
}

interface Endpoint {
  entityId: string;
  card: Cardinality;
}

function isEntity(node: DiagramNode | undefined): node is DiagramNode {
  return !!node && (node.kind === "entity" || node.kind === "weakEntity");
}

function isAttribute(node: DiagramNode | undefined): node is DiagramNode {
  return node?.kind === "attribute";
}

function relationCardinality(card: Cardinality): {
  cardinality: RelationCardinality;
  optional: boolean;
} {
  switch (card) {
    case "N":
    case "M":
    case "1..N":
      return { cardinality: "N", optional: false };
    case "0..N":
      return { cardinality: "N", optional: true };
    case "0..1":
      return { cardinality: "1", optional: true };
    case "1":
    default:
      return { cardinality: "1", optional: false };
  }
}

function makeRelation(
  id: string,
  label: string,
  first: Endpoint,
  second: Endpoint,
): SchemaRelation {
  const from = relationCardinality(first.card);
  const to = relationCardinality(second.card);
  const name = label.trim();
  const normalized = name.toLowerCase();

  return {
    id,
    name:
      name && normalized !== "relación" && normalized !== "relacion"
        ? name
        : undefined,
    from: first.entityId,
    to: second.entityId,
    fromCardinality: from.cardinality,
    toCardinality: to.cardinality,
    fromOptional: from.optional,
    toOptional: to.optional,
  };
}

function extractEnums(diagram: Diagram): SchemaEnum[] {
  const enums: SchemaEnum[] = [];
  const seen = new Set<string>();

  for (const node of diagram.nodes) {
    if (node.kind !== "text") continue;

    const match = node.label.match(/^enum\s+([A-Za-z_]\w*)\s*\{\s*([^}]*?)\s*\}\s*$/);
    if (!match) continue;

    const name = match[1];
    if (seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());

    enums.push({
      id: node.id,
      name,
      values: match[2]
        .split(",")
        .map((value) => value.trim())
        .filter(Boolean),
    });
  }

  return enums;
}

export function extractSchema(diagram: Diagram): ExtractResult {
  const warnings: string[] = [];
  const nodesById = new Map(diagram.nodes.map((node) => [node.id, node]));

  const entities = diagram.nodes
    .filter(isEntity)
    .map((node) => ({
      id: node.id,
      name: node.label.trim() || "Entidad",
      weak: node.kind === "weakEntity",
      attributes: [] as SchemaAttribute[],
    }));

  const entityById = new Map(entities.map((entity) => [entity.id, entity]));

  const attributeParent = new Map<string, string>();
  for (const edge of diagram.edges) {
    const from = nodesById.get(edge.from);
    const to = nodesById.get(edge.to);

    if (edge.variant === "attribute") {
      if (isEntity(from) && isAttribute(to)) attributeParent.set(to.id, from.id);
      else if (isEntity(to) && isAttribute(from)) attributeParent.set(from.id, to.id);
    } else if (isEntity(from) && isAttribute(to)) {
      attributeParent.set(to.id, from.id);
    } else if (isEntity(to) && isAttribute(from)) {
      attributeParent.set(from.id, to.id);
    }
  }

  for (const node of diagram.nodes) {
    if (node.kind !== "attribute") continue;

    const entityId = attributeParent.get(node.id);
    const entity = entityId ? entityById.get(entityId) : undefined;
    if (!entity) {
      warnings.push(
        `El atributo "${node.label}" no está conectado a una entidad y se omitió.`,
      );
      continue;
    }

    entity.attributes.push({
      id: node.id,
      name: node.label.trim() || "campo",
      type: node.dataType?.trim() || "String",
      primaryKey: node.primaryKey,
      unique: node.unique,
      nullable: node.nullable,
    });
  }

  const relations: SchemaRelation[] = [];
  const handledEdges = new Set<string>();

  for (const node of diagram.nodes) {
    if (node.kind !== "relationship") continue;

    const endpoints: Endpoint[] = [];
    for (const edge of diagram.edges) {
      if (edge.variant === "attribute") continue;
      if (edge.from !== node.id && edge.to !== node.id) continue;

      const otherId = edge.from === node.id ? edge.to : edge.from;
      const other = nodesById.get(otherId);
      if (!isEntity(other)) continue;

      const card =
        edge.from === node.id ? edge.toCardinality : edge.fromCardinality;
      endpoints.push({ entityId: other.id, card: card ?? "1" });
      handledEdges.add(edge.id);
    }

    if (endpoints.length !== 2) {
      warnings.push(
        `La relación "${node.label}" tiene ${endpoints.length} extremos y se omitió (solo se admiten binarias).`,
      );
      continue;
    }

    relations.push(makeRelation(node.id, node.label, endpoints[0], endpoints[1]));
  }

  for (const edge of diagram.edges) {
    if (handledEdges.has(edge.id) || edge.variant === "attribute") continue;

    const from = nodesById.get(edge.from);
    const to = nodesById.get(edge.to);
    if (!isEntity(from) || !isEntity(to)) continue;

    relations.push(
      makeRelation(edge.id, edge.label ?? "", {
        entityId: from.id,
        card: edge.fromCardinality ?? "1",
      }, {
        entityId: to.id,
        card: edge.toCardinality ?? "1",
      }),
    );
  }

  return {
    model: { entities, relations, enums: extractEnums(diagram) },
    warnings,
  };
}
