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

/** Extremos de una conexión dibujada de borde a borde. */
export function edgeEndpoints(
  from: DiagramNode,
  to: DiagramNode,
): { start: Point; end: Point } {
  const fromBounds = getNodeBounds(from);
  const toBounds = getNodeBounds(to);
  const fromCenter = { x: from.x, y: from.y };
  const toCenter = { x: to.x, y: to.y };

  return {
    start: lineRectIntersection(fromCenter, toCenter, fromBounds),
    end: lineRectIntersection(toCenter, fromCenter, toBounds),
  };
}
