import { describe, expect, it } from "vitest";

import { createNode } from "@/features/diagrams/model";

import { routeEdge, snapBoundsToGrid, snapBoundsToGuides, snapToGrid } from "./geometry";

describe("snapToGrid", () => {
  it("redondea al múltiplo más cercano", () => {
    expect(snapToGrid(5)).toBe(0);
    expect(snapToGrid(13)).toBe(24);
    expect(snapToGrid(-7)).toBe(0);
    expect(snapToGrid(-13)).toBe(-24);
  });
});

describe("routeEdge", () => {
  it("devuelve una ruta con inicio y fin", () => {
    const from = createNode({ kind: "entity", x: 0, y: 0 });
    const to = createNode({ kind: "entity", x: 200, y: 0 });
    const points = routeEdge(from, to);

    expect(points.length).toBeGreaterThan(1);
    expect(points[0]).toEqual({ x: from.width / 2, y: 0 });
    expect(points[points.length - 1]).toEqual({ x: 200 - to.width / 2, y: 0 });
  });

  it("crea un bucle para la autoconexión", () => {
    const node = createNode({ kind: "entity", x: 0, y: 0 });
    const points = routeEdge(node, node);
    expect(points.length).toBe(4);
  });
});

describe("snapBoundsToGrid", () => {
  it("encaja los bordes a la grilla", () => {
    const snapped = snapBoundsToGrid(
      { left: 5, top: 7, right: 103, bottom: 55 },
      24,
      40,
      24,
    );

    expect(snapped).toEqual({ left: 0, top: 0, right: 96, bottom: 48 });
  });

  it("mantiene el tamaño mínimo", () => {
    const snapped = snapBoundsToGrid(
      { left: 0, top: 0, right: 8, bottom: 8 },
      24,
      40,
      24,
    );

    expect(snapped.right - snapped.left).toBe(40);
    expect(snapped.bottom - snapped.top).toBe(24);
  });
});

describe("snapBoundsToGuides", () => {
  it("alinea el centro con el de otro nodo", () => {
    const other = createNode({ kind: "entity", x: 0, y: 0, width: 100, height: 50 });
    // Con una grilla muy grande, el encaje lo decide la alineación.
    const result = snapBoundsToGuides(
      { left: -48, top: -25, right: 52, bottom: 25 },
      [other],
      1000,
      8,
    );

    expect(result.bounds.left).toBe(-50);
    expect(result.bounds.right).toBe(50);
    expect(result.vertical).toContain(-50);
  });

  it("encaja a la grilla cuando no hay guías cercanas", () => {
    const other = createNode({ kind: "entity", x: 1000, y: 1000 });
    const result = snapBoundsToGuides(
      { left: 5, top: 7, right: 105, bottom: 57 },
      [other],
      24,
      8,
    );

    expect(result.bounds.left).toBe(0);
    expect(result.bounds.top).toBe(0);
  });
});
