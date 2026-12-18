"use client";

import type { DiagramEdge, DiagramNode } from "@/features/diagrams/model";

import { edgeEndpoints } from "../geometry";

interface EdgesLayerProps {
  nodes: DiagramNode[];
  edges: DiagramEdge[];
}

export function EdgesLayer({ nodes, edges }: EdgesLayerProps) {
  const byId = new Map(nodes.map((node) => [node.id, node]));

  return (
    <g>
      {edges.map((edge) => {
        const from = byId.get(edge.from);
        const to = byId.get(edge.to);
        if (!from || !to) return null;

        const { start, end } = edgeEndpoints(from, to);

        return (
          <line
            key={edge.id}
            x1={start.x}
            y1={start.y}
            x2={end.x}
            y2={end.y}
            stroke="var(--color-line-strong)"
            strokeWidth={1.5}
            strokeDasharray={edge.style === "dashed" ? "6 4" : undefined}
            strokeLinecap="round"
          />
        );
      })}
    </g>
  );
}
