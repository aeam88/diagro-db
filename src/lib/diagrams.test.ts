import { describe, expect, it } from "vitest";

import { parseDiagramPatch } from "./diagrams";

describe("parseDiagramPatch", () => {
  it("acepta cambios de visibilidad", () => {
    expect(parseDiagramPatch({ isPublic: true })).toEqual({ isPublic: true });
    expect(parseDiagramPatch({ isPublic: false })).toEqual({ isPublic: false });
  });

  it("rechaza valores no booleanos", () => {
    expect(parseDiagramPatch({ isPublic: "sí" })).toBeNull();
    expect(parseDiagramPatch({ isPublic: 1 })).toBeNull();
  });

  it("sigue validando nodos y aristas", () => {
    expect(parseDiagramPatch({ nodes: "nope" })).toBeNull();
    expect(parseDiagramPatch({ edges: [{}] })).toBeNull();
    expect(parseDiagramPatch({ name: "" })).toBeNull();
  });

  it("rechaza parches vacíos", () => {
    expect(parseDiagramPatch({})).toBeNull();
  });
});
