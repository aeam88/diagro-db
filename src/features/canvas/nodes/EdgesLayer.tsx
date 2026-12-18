"use client";

import type { PointerEvent as ReactPointerEvent } from "react";

import type { Cardinality, DiagramEdge, DiagramNode } from "@/features/diagrams/model";

import {
  endpointLabelPosition,
  offsetPolyline,
  pointsToPath,
  polylineMidpoint,
  routeEdge,
} from "../geometry";

interface EdgesLayerProps {
  nodes: DiagramNode[];
  edges: DiagramEdge[];
  selectedEdgeIds: string[];
  onSelectEdge: (id: string) => void;
  onCycleCardinality: (id: string, end: "from" | "to") => void;
}

function CardinalityBadge({
  position,
  value,
  onCycle,
}: {
  position: { x: number; y: number };
  value: Cardinality | undefined;
  onCycle: () => void;
}) {
  return (
    <g
      transform={`translate(${position.x} ${position.y})`}
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => {
        event.stopPropagation();
        onCycle();
      }}
      style={{ cursor: "pointer" }}
    >
      <circle
        r={9}
        fill="var(--color-surface)"
        stroke={value ? "var(--color-line-strong)" : "var(--color-accent)"}
        strokeWidth={1}
        strokeDasharray={value ? undefined : "3 2"}
      />
      <text
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={11}
        fill={value ? "var(--color-foreground)" : "var(--color-accent)"}
        style={{ userSelect: "none" }}
      >
        {value ?? "+"}
      </text>
    </g>
  );
}

export function EdgesLayer({
  nodes,
  edges,
  selectedEdgeIds,
  onSelectEdge,
  onCycleCardinality,
}: EdgesLayerProps) {
  const byId = new Map(nodes.map((node) => [node.id, node]));

  return (
    <g>
      {edges.map((edge) => {
        const from = byId.get(edge.from);
        const to = byId.get(edge.to);
        if (!from || !to) return null;

        const points = routeEdge(from, to);
        const path = pointsToPath(points);
        const selected = selectedEdgeIds.includes(edge.id);
        const stroke = selected
          ? "var(--color-accent)"
          : "var(--color-line-strong)";
        const strokeWidth = selected ? 2.5 : 1.5;

        const fromCenter = { x: from.x, y: from.y };
        const toCenter = { x: to.x, y: to.y };
        const fromLabel = endpointLabelPosition(fromCenter, points[0]);
        const toLabel = endpointLabelPosition(toCenter, points[points.length - 1]);
        const midpoint = polylineMidpoint(points);
        const labelWidth = edge.label ? edge.label.length * 7 + 14 : 0;

        return (
          <g key={edge.id}>
            {edge.style === "double" && (
              <path
                d={pointsToPath(offsetPolyline(points, 3))}
                fill="none"
                stroke={stroke}
                strokeWidth={1.25}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            <path
              d={path}
              fill="none"
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeDasharray={edge.style === "dashed" ? "6 4" : undefined}
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Área de golpeo amplia para seleccionar la conexión. */}
            <path
              d={path}
              fill="none"
              stroke="transparent"
              strokeWidth={14}
              strokeLinecap="round"
              strokeLinejoin="round"
              pointerEvents="stroke"
              onPointerDown={(event: ReactPointerEvent<SVGPathElement>) => {
                event.stopPropagation();
                onSelectEdge(edge.id);
              }}
            />

            {edge.variant !== "attribute" && (
              <>
                <CardinalityBadge
                  position={fromLabel}
                  value={edge.fromCardinality}
                  onCycle={() => onCycleCardinality(edge.id, "from")}
                />
                <CardinalityBadge
                  position={toLabel}
                  value={edge.toCardinality}
                  onCycle={() => onCycleCardinality(edge.id, "to")}
                />
              </>
            )}

            {edge.label && (
              <g
                transform={`translate(${midpoint.x} ${midpoint.y})`}
                onPointerDown={(event) => {
                  event.stopPropagation();
                  onSelectEdge(edge.id);
                }}
                style={{ cursor: "pointer" }}
              >
                <rect
                  x={-labelWidth / 2}
                  y={-9}
                  width={labelWidth}
                  height={18}
                  rx={5}
                  fill="var(--color-surface)"
                  stroke="var(--color-line)"
                />
                <text
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={11}
                  fill="var(--color-foreground)"
                  style={{ userSelect: "none" }}
                >
                  {edge.label}
                </text>
              </g>
            )}
          </g>
        );
      })}
    </g>
  );
}
