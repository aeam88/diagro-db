import { getNodeBounds, type DiagramNode } from "@/features/diagrams/model";

import type { Bounds, Point } from "./camera";

export const SNAP_SIZE = 24;

export function snapToGrid(value: number, size: number = SNAP_SIZE): number {
  return Math.round(value / size) * size;
}

/** Límites que envuelven todos los nodos (o null si no hay). */
export function nodesBounds(nodes: DiagramNode[]): Bounds | null {
  if (nodes.length === 0) return null;

  const boxes = nodes.map(getNodeBounds);
  return {
    left: Math.min(...boxes.map((box) => box.left)),
    top: Math.min(...boxes.map((box) => box.top)),
    right: Math.max(...boxes.map((box) => box.right)),
    bottom: Math.max(...boxes.map((box) => box.bottom)),
  };
}

/**
 * Punto donde el segmento que va de `origin` a `target` cruza el borde
 * del rectángulo `bounds`. Se usa para unir formas de borde a borde.
 */
export function lineRectIntersection(
  origin: Point,
  target: Point,
  bounds: Bounds,
): Point {
  const dx = target.x - origin.x;
  const dy = target.y - origin.y;

  if (dx === 0 && dy === 0) return origin;

  let tMin = 0;
  let tMax = 1;
  const p = [-dx, dx, -dy, dy];
  const q = [
    origin.x - bounds.left,
    bounds.right - origin.x,
    origin.y - bounds.top,
    bounds.bottom - origin.y,
  ];

  for (let i = 0; i < 4; i += 1) {
    if (p[i] === 0) {
      if (q[i] < 0) return origin;
      continue;
    }
    const t = q[i] / p[i];
    if (p[i] < 0) tMin = Math.max(tMin, t);
    else tMax = Math.min(tMax, t);
  }

  const t = Math.min(tMin, tMax);
  return { x: origin.x + dx * t, y: origin.y + dy * t };
}

type Side = "left" | "right" | "top" | "bottom";

function sideMidpoint(bounds: Bounds, side: Side): Point {
  switch (side) {
    case "left":
      return { x: bounds.left, y: (bounds.top + bounds.bottom) / 2 };
    case "right":
      return { x: bounds.right, y: (bounds.top + bounds.bottom) / 2 };
    case "top":
      return { x: (bounds.left + bounds.right) / 2, y: bounds.top };
    case "bottom":
      return { x: (bounds.left + bounds.right) / 2, y: bounds.bottom };
  }
}

/**
 * Ruta ortogonal (escalada) entre dos nodos, de borde a borde.
 * Se recalcula en cada render a partir de las posiciones actuales.
 */
export function routeEdge(from: DiagramNode, to: DiagramNode): Point[] {
  const fromBounds = getNodeBounds(from);
  const toBounds = getNodeBounds(to);

  // Autoconexión: bucle a la derecha.
  if (from.id === to.id) {
    const midY = (fromBounds.top + fromBounds.bottom) / 2;
    return [
      { x: fromBounds.right, y: midY - 12 },
      { x: fromBounds.right + 52, y: midY - 34 },
      { x: fromBounds.right + 52, y: midY + 34 },
      { x: fromBounds.right, y: midY + 12 },
    ];
  }

  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const horizontal = Math.abs(dx) > Math.abs(dy);

  const fromSide: Side = horizontal
    ? dx > 0
      ? "right"
      : "left"
    : dy > 0
      ? "bottom"
      : "top";
  const toSide: Side = horizontal
    ? dx > 0
      ? "left"
      : "right"
    : dy > 0
      ? "top"
      : "bottom";

  const start = sideMidpoint(fromBounds, fromSide);
  const end = sideMidpoint(toBounds, toSide);
  const fromHorizontal = fromSide === "left" || fromSide === "right";
  const toHorizontal = toSide === "left" || toSide === "right";

  if (fromHorizontal && toHorizontal) {
    const xMid = (start.x + end.x) / 2;
    return [start, { x: xMid, y: start.y }, { x: xMid, y: end.y }, end];
  }
  if (!fromHorizontal && !toHorizontal) {
    const yMid = (start.y + end.y) / 2;
    return [start, { x: start.x, y: yMid }, { x: end.x, y: yMid }, end];
  }
  if (fromHorizontal) {
    return [start, { x: end.x, y: start.y }, end];
  }
  return [start, { x: start.x, y: end.y }, end];
}

export function pointsToPath(points: Point[]): string {
  return points
    .map((point, index) => `${index === 0 ? "M" : "L"}${point.x} ${point.y}`)
    .join(" ");
}

/** Punto medio de una polilínea (para la etiqueta de la relación). */
export function polylineMidpoint(points: Point[]): Point {
  if (points.length === 0) return { x: 0, y: 0 };
  if (points.length === 1) return points[0];

  const middle = Math.floor(points.length / 2);
  const before = points[middle - 1];
  const after = points[middle];
  return {
    x: (before.x + after.x) / 2,
    y: (before.y + after.y) / 2,
  };
}

/** Desplaza una polilínea una distancia perpendicular (para línea doble). */
export function offsetPolyline(points: Point[], distance: number): Point[] {
  if (points.length < 2) return points;

  return points.map((point, index) => {
    const previous = points[index - 1] ?? point;
    const next = points[index + 1] ?? point;
    const d1x = point.x - previous.x;
    const d1y = point.y - previous.y;
    const d2x = next.x - point.x;
    const d2y = next.y - point.y;
    const l1 = Math.hypot(d1x, d1y) || 1;
    const l2 = Math.hypot(d2x, d2y) || 1;
    const nx = -(d1y / l1) + -(d2y / l2);
    const ny = d1x / l1 + d2x / l2;
    const length = Math.hypot(nx, ny) || 1;

    return {
      x: point.x + (nx / length) * distance,
      y: point.y + (ny / length) * distance,
    };
  });
}

/** Posición de una etiqueta de cardinalidad, separada del borde del nodo. */
export function endpointLabelPosition(
  center: Point,
  endpoint: Point,
  offset = 18,
): Point {
  const dx = endpoint.x - center.x;
  const dy = endpoint.y - center.y;
  const length = Math.hypot(dx, dy) || 1;

  return {
    x: endpoint.x + (dx / length) * offset,
    y: endpoint.y + (dy / length) * offset,
  };
}
