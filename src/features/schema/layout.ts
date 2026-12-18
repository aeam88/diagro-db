import dagre from "dagre";

import {
  createEdge,
  createNode,
  type Cardinality,
  type Diagram,
  type DiagramEdge,
  type DiagramNode,
} from "@/features/diagrams/model";

import type { SchemaModel, SchemaRelation } from "./model";

const ENTITY_HEIGHT = 76;
const ATTRIBUTE_HEIGHT = 56;
const RELATIONSHIP_HEIGHT = 84;
const TEXT_HEIGHT = 40;
const GAP = 20;
const NODE_SEP = 48;
const RANK_SEP = 90;
const EDGE_SEP = 16;
const ENUM_ROW_WIDTH = 1000;

export interface SchemaDiagramOptions {
  id: string;
  name: string;
  createdAt: string;
}

function clamp(min: number, value: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function relationLabel(relation: SchemaRelation): string {
  return relation.name?.trim() || "relación";
}

/** Codifica la opcionalidad en la cardinalidad que se dibuja. */
function edgeCardinality(
  cardinality: SchemaRelation["fromCardinality"],
  optional: boolean | undefined,
): Cardinality {
  if (cardinality === "1") return optional ? "0..1" : "1";
  return optional ? "0..N" : "N";
}

function nodesBounds(nodes: DiagramNode[]) {
  if (nodes.length === 0) return null;

  const boxes = nodes.map((node) => ({
    left: node.x - node.width / 2,
    top: node.y - node.height / 2,
    right: node.x + node.width / 2,
    bottom: node.y + node.height / 2,
  }));

  return {
    left: Math.min(...boxes.map((box) => box.left)),
    top: Math.min(...boxes.map((box) => box.top)),
    right: Math.max(...boxes.map((box) => box.right)),
    bottom: Math.max(...boxes.map((box) => box.bottom)),
  };
}

/**
 * Convierte el modelo intermedio en un diagrama posicionado. Las entidades y
 * relaciones se distribuyen con dagre; los atributos se apilan en la parte
 * superior de su entidad reservando ese espacio en el layout.
 */
export function schemaToDiagram(
  model: SchemaModel,
  options: SchemaDiagramOptions,
): Diagram {
  const nodes: DiagramNode[] = [];
  const edges: DiagramEdge[] = [];

  const entityIds = new Set(model.entities.map((entity) => entity.id));
  const relations = model.relations.filter(
    (relation) => entityIds.has(relation.from) && entityIds.has(relation.to),
  );

  const entitySizes = new Map<string, { width: number; height: number }>();
  for (const entity of model.entities) {
    entitySizes.set(entity.id, {
      width: clamp(170, entity.name.length * 8.5 + 72, 340),
      height: ENTITY_HEIGHT,
    });
  }

  const attributeSizes = new Map<string, { width: number; height: number }>();
  for (const entity of model.entities) {
    for (const attribute of entity.attributes) {
      const label = attribute.type
        ? `${attribute.name} ${attribute.type}`
        : attribute.name;
      attributeSizes.set(attribute.id, {
        width: clamp(140, label.length * 7.4 + 40, 300),
        height: ATTRIBUTE_HEIGHT,
      });
    }
  }

  /**
   * Tamaño inflado de cada entidad: el real más el espacio reservado para la
   * parrila de atributos superior. El centro de dagre es el centro del bloque.
   */
  const inflatedSizes = new Map<string, { width: number; height: number }>();
  for (const entity of model.entities) {
    const size = entitySizes.get(entity.id)!;
    const attrs = entity.attributes;
    const cols = attrs.length <= 2 ? 1 : 2;
    const rows = Math.ceil(attrs.length / cols);
    const maxWidth = attrs.reduce(
      (max, attribute) => Math.max(max, attributeSizes.get(attribute.id)!.width),
      0,
    );
    const stackWidth = cols * maxWidth + (cols - 1) * GAP;
    const stackHeight = rows * ATTRIBUTE_HEIGHT + (rows - 1) * GAP;
    const padTop = attrs.length > 0 ? stackHeight + GAP : 0;
    const padX = Math.max(0, (stackWidth - size.width) / 2);

    inflatedSizes.set(entity.id, {
      width: size.width + padX * 2,
      height: size.height + padTop,
    });
  }

  const graph = new dagre.graphlib.Graph();
  graph.setGraph({
    rankdir: "LR",
    nodesep: NODE_SEP,
    ranksep: RANK_SEP,
    edgesep: EDGE_SEP,
    marginx: 40,
    marginy: 40,
  });
  graph.setDefaultEdgeLabel(() => ({}));

  for (const entity of model.entities) {
    const inflated = inflatedSizes.get(entity.id)!;
    graph.setNode(entity.id, {
      width: inflated.width,
      height: inflated.height,
    });
  }

  const relationSizes = new Map<string, { width: number; height: number }>();
  for (const relation of relations) {
    const label = relationLabel(relation);
    const width = clamp(130, label.length * 8 + 48, 280);
    relationSizes.set(relation.id, { width, height: RELATIONSHIP_HEIGHT });
    graph.setNode(relation.id, { width, height: RELATIONSHIP_HEIGHT });
  }

  for (const relation of relations) {
    graph.setEdge(relation.from, relation.id);
    graph.setEdge(relation.id, relation.to);
  }

  dagre.layout(graph);

  // Entidades y atributos.
  for (const entity of model.entities) {
    const position = graph.node(entity.id);
    const size = entitySizes.get(entity.id)!;
    const inflated = inflatedSizes.get(entity.id)!;
    const padTop = inflated.height - size.height;
    const entityX = position.x;
    const entityY = position.y + padTop / 2;

    nodes.push(
      createNode({
        id: entity.id,
        kind: "entity",
        x: entityX,
        y: entityY,
        width: size.width,
        height: size.height,
        label: entity.name,
        primaryKey: false,
        unique: false,
        nullable: false,
      }),
    );

    const attrs = entity.attributes;
    const cols = attrs.length <= 2 ? 1 : 2;
    const maxWidth = attrs.reduce(
      (max, attribute) => Math.max(max, attributeSizes.get(attribute.id)!.width),
      0,
    );
    const stackWidth = cols * maxWidth + (cols - 1) * GAP;
    const stackTop = position.y - inflated.height / 2;

    attrs.forEach((attribute, index) => {
      const row = Math.floor(index / cols);
      const col = index % cols;
      const attributeSize = attributeSizes.get(attribute.id)!;
      const itemsInRow = Math.min(cols, attrs.length - row * cols);
      const rowOffset = ((cols - itemsInRow) * (maxWidth + GAP)) / 2;
      const attributeX =
        entityX -
        stackWidth / 2 +
        maxWidth / 2 +
        col * (maxWidth + GAP) +
        rowOffset;
      const attributeY =
        stackTop + attributeSize.height / 2 + row * (attributeSize.height + GAP);

      nodes.push(
        createNode({
          id: attribute.id,
          kind: "attribute",
          x: attributeX,
          y: attributeY,
          width: attributeSize.width,
          height: attributeSize.height,
          label: attribute.name,
          dataType: attribute.type,
          primaryKey: attribute.primaryKey,
          unique: attribute.unique,
          nullable: attribute.nullable,
        }),
      );

      edges.push(
        createEdge({
          from: entity.id,
          to: attribute.id,
          style: "solid",
          variant: "attribute",
        }),
      );
    });
  }

  // Relaciones y sus aristas.
  for (const relation of relations) {
    const position = graph.node(relation.id);
    const size = relationSizes.get(relation.id)!;

    nodes.push(
      createNode({
        id: relation.id,
        kind: "relationship",
        x: position.x,
        y: position.y,
        width: size.width,
        height: size.height,
        label: relationLabel(relation),
        primaryKey: false,
        unique: false,
        nullable: false,
      }),
    );

    edges.push(
      createEdge({
        from: relation.from,
        to: relation.id,
        fromCardinality: edgeCardinality(
          relation.fromCardinality,
          relation.fromOptional,
        ),
        style: "solid",
        variant: "relationship",
      }),
      createEdge({
        from: relation.id,
        to: relation.to,
        toCardinality: edgeCardinality(
          relation.toCardinality,
          relation.toOptional,
        ),
        style: "solid",
        variant: "relationship",
      }),
    );
  }

  // Enums como notas de texto bajo el diagrama.
  if (model.enums.length > 0) {
    const bounds = nodesBounds(nodes);
    if (bounds) {
      let cursorX = bounds.left;
      let cursorY = bounds.bottom + 56;

      for (const item of model.enums) {
        const label = `enum ${item.name} { ${item.values.join(", ")} }`;
        const width = clamp(160, label.length * 7.4 + 40, 900);

        if (cursorX > bounds.left && cursorX + width > bounds.left + ENUM_ROW_WIDTH) {
          cursorX = bounds.left;
          cursorY += TEXT_HEIGHT + GAP;
        }

        nodes.push(
          createNode({
            id: item.id,
            kind: "text",
            x: cursorX + width / 2,
            y: cursorY,
            width,
            height: TEXT_HEIGHT,
            label,
            primaryKey: false,
            unique: false,
            nullable: false,
          }),
        );

        cursorX += width + GAP;
      }
    }
  }

  // Centra el contenido en el origen de coordenadas de mundo.
  const finalBounds = nodesBounds(nodes);
  if (finalBounds) {
    const offsetX = -(finalBounds.left + finalBounds.right) / 2;
    const offsetY = -(finalBounds.top + finalBounds.bottom) / 2;
    for (const node of nodes) {
      node.x += offsetX;
      node.y += offsetY;
    }
  }

  return {
    id: options.id,
    name: options.name,
    nodes,
    edges,
    createdAt: options.createdAt,
    updatedAt: new Date().toISOString(),
  };
}
