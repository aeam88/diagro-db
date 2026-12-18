import { describe, expect, it } from "vitest";

import { TEMPLATES } from "./templates";

describe("plantillas", () => {
  it("incluye universidad, e-commerce y ERP", () => {
    expect(TEMPLATES.map((template) => template.id)).toEqual([
      "universidad",
      "ecommerce",
      "erp",
    ]);
  });

  for (const template of TEMPLATES) {
    it(`${template.name} genera un diagrama válido`, () => {
      const diagram = template.build();
      const ids = new Set(diagram.nodes.map((node) => node.id));

      expect(diagram.name).toBe(template.name);
      expect(diagram.nodes.length).toBeGreaterThan(3);
      expect(diagram.edges.length).toBeGreaterThan(0);
      expect(ids.size).toBe(diagram.nodes.length);

      for (const edge of diagram.edges) {
        expect(ids.has(edge.from)).toBe(true);
        expect(ids.has(edge.to)).toBe(true);
      }

      // Las conexiones de atributos se marcan con la variante `attribute`.
      const attributeEdges = diagram.edges.filter(
        (edge) => edge.variant === "attribute",
      );
      expect(attributeEdges.length).toBeGreaterThan(0);
    });

    it(`${template.name} genera ids estables por ejecución`, () => {
      const first = template.build();
      const second = template.build();
      expect(first.nodes.map((node) => node.label)).toEqual(
        second.nodes.map((node) => node.label),
      );
    });
  }
});
