"use client";

import { getNodeBounds, type Diagram } from "@/features/diagrams/model";

import { EdgesLayer } from "./nodes/EdgesLayer";
import { NodeShape } from "./nodes/NodeShape";

const PADDING = 48;

export function ReadOnlyDiagram({ diagram }: { diagram: Diagram }) {
  if (diagram.nodes.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-muted">
        Diagrama vacío
      </div>
    );
  }

  const boxes = diagram.nodes.map(getNodeBounds);
  const left = Math.min(...boxes.map((box) => box.left)) - PADDING;
  const top = Math.min(...boxes.map((box) => box.top)) - PADDING;
  const right = Math.max(...boxes.map((box) => box.right)) + PADDING;
  const bottom = Math.max(...boxes.map((box) => box.bottom)) + PADDING;

  return (
    <svg
      viewBox={`${left} ${top} ${right - left} ${bottom - top}`}
      preserveAspectRatio="xMidYMid meet"
      className="h-full w-full"
      role="img"
      aria-label={diagram.name}
    >
      <EdgesLayer
        nodes={diagram.nodes}
        edges={diagram.edges}
        selectedEdgeIds={[]}
        onSelectEdge={() => undefined}
        onCycleCardinality={() => undefined}
      />
      {diagram.nodes.map((node) => (
        <NodeShape key={node.id} node={node} selected={false} />
      ))}
    </svg>
  );
}
