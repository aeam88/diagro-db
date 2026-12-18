"use client";

import type { PointerEvent as ReactPointerEvent } from "react";

import type { DiagramNode } from "@/features/diagrams/model";

export type ResizeHandle = "nw" | "ne" | "sw" | "se";

interface NodeShapeProps {
  node: DiagramNode;
  selected: boolean;
  pending?: boolean;
  cursor?: string;
  connectionHandles?: boolean;
  onPointerDown?: (event: ReactPointerEvent<SVGGElement>) => void;
  onDoubleClick?: (event: ReactPointerEvent<SVGGElement>) => void;
  onResizeStart?: (
    handle: ResizeHandle,
    event: ReactPointerEvent<SVGGElement>,
  ) => void;
  onConnectStart?: (event: ReactPointerEvent<SVGGElement>) => void;
}

const CONNECTION_SIDES = [
  { id: "left", x: -1, y: 0 },
  { id: "right", x: 1, y: 0 },
  { id: "top", x: 0, y: -1 },
  { id: "bottom", x: 0, y: 1 },
] as const;

const FILL = "var(--color-raised)";
const STROKE = "var(--color-line-strong)";
const ACCENT = "var(--color-accent)";
const TEXT = "var(--color-foreground)";
const MUTED = "var(--color-muted)";

const HANDLES: { id: ResizeHandle; cursor: string }[] = [
  { id: "nw", cursor: "nwse-resize" },
  { id: "ne", cursor: "nesw-resize" },
  { id: "sw", cursor: "nesw-resize" },
  { id: "se", cursor: "nwse-resize" },
];

export function NodeShape({
  node,
  selected,
  pending = false,
  cursor = "default",
  connectionHandles = false,
  onPointerDown,
  onDoubleClick,
  onResizeStart,
  onConnectStart,
}: NodeShapeProps) {
  const { width, height } = node;
  const active = selected || pending;
  const stroke = active ? ACCENT : STROKE;
  const strokeWidth = active ? 2 : 1.5;
  const fontSize =
    node.kind === "relationship" ? 12 : node.kind === "attribute" ? 13 : 14;

  return (
    <g
      transform={`translate(${node.x} ${node.y})`}
      onPointerDown={onPointerDown}
      onDoubleClick={onDoubleClick}
      style={{ cursor }}
    >
      {node.kind === "entity" && (
        <rect
          x={-width / 2}
          y={-height / 2}
          width={width}
          height={height}
          rx={10}
          fill={FILL}
          stroke={stroke}
          strokeWidth={strokeWidth}
        />
      )}

      {node.kind === "weakEntity" && (
        <>
          <rect
            x={-width / 2}
            y={-height / 2}
            width={width}
            height={height}
            rx={10}
            fill={FILL}
            stroke={stroke}
            strokeWidth={strokeWidth}
          />
          <rect
            x={-width / 2 + 5}
            y={-height / 2 + 5}
            width={width - 10}
            height={height - 10}
            rx={6}
            fill="none"
            stroke={stroke}
            strokeWidth={strokeWidth}
          />
        </>
      )}

      {node.kind === "attribute" && (
        <ellipse
          cx={0}
          cy={0}
          rx={width / 2}
          ry={height / 2}
          fill={FILL}
          stroke={stroke}
          strokeWidth={strokeWidth}
        />
      )}

      {node.kind === "relationship" && (
        <polygon
          points={`0,${-height / 2} ${width / 2},0 0,${height / 2} ${-width / 2},0`}
          fill={FILL}
          stroke={stroke}
          strokeWidth={strokeWidth}
          strokeLinejoin="round"
        />
      )}

      {node.kind === "text" && (
        <rect
          x={-width / 2}
          y={-height / 2}
          width={width}
          height={height}
          fill="transparent"
        />
      )}

      {node.kind === "attribute" && node.dataType ? (
        <>
          <text
            x={0}
            y={node.primaryKey ? -7 : -2}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={fontSize}
            fill={TEXT}
            style={{ textDecoration: node.primaryKey ? "underline" : "none" }}
          >
            {node.label}
          </text>
          <text
            x={0}
            y={11}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={10}
            fill={MUTED}
          >
            {node.dataType}
          </text>
        </>
      ) : (
        <text
          x={0}
          y={0}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={fontSize}
          fill={TEXT}
          style={{ textDecoration: node.primaryKey ? "underline" : "none" }}
        >
          {node.label}
        </text>
      )}

      {connectionHandles &&
        onConnectStart &&
        CONNECTION_SIDES.map((side) => {
          const x = (side.x * width) / 2;
          const y = (side.y * height) / 2;

          return (
            <g
              key={side.id}
              data-ui="true"
              transform={`translate(${x} ${y})`}
              onPointerDown={(event) => {
                event.stopPropagation();
                onConnectStart(event);
              }}
              style={{ cursor: "crosshair" }}
            >
              <circle r={11} fill="transparent" pointerEvents="all" />
              <circle
                r={5}
                fill="var(--color-surface)"
                stroke="var(--color-accent)"
                strokeWidth={1.5}
                pointerEvents="none"
              />
            </g>
          );
        })}

      {selected &&
        onResizeStart &&
        HANDLES.map((handle) => {
          const x = handle.id.includes("w") ? -width / 2 : width / 2;
          const y = handle.id.includes("n") ? -height / 2 : height / 2;

          return (
            <rect
              key={handle.id}
              data-ui="true"
              x={x - 4}
              y={y - 4}
              width={8}
              height={8}
              rx={2}
              fill="var(--color-surface)"
              stroke={ACCENT}
              strokeWidth={1.5}
              style={{ cursor: handle.cursor }}
              onPointerDown={(event) => {
                event.stopPropagation();
                onResizeStart(handle.id, event);
              }}
            />
          );
        })}
    </g>
  );
}
