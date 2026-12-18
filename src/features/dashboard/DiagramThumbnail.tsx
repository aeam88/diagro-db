import type { DiagramEdge, DiagramNode } from "@/features/diagrams/model";

const STROKE = "#3f3f4a";
const FILL = "#16161a";
const TEXT = "#a1a1aa";

function truncate(label: string, max = 18) {
  return label.length > max ? `${label.slice(0, max - 1)}…` : label;
}

function NodeShape({ node }: { node: DiagramNode }) {
  const left = node.x - node.width / 2;
  const top = node.y - node.height / 2;
  const right = node.x + node.width / 2;
  const bottom = node.y + node.height / 2;

  const label = (
    <text
      x={node.x}
      y={node.y}
      textAnchor="middle"
      dominantBaseline="central"
      fill={TEXT}
      fontSize={16}
      fontFamily="inherit"
    >
      {truncate(node.label)}
    </text>
  );

  switch (node.kind) {
    case "entity":
      return (
        <g key={node.id}>
          <rect
            x={left}
            y={top}
            width={node.width}
            height={node.height}
            rx={8}
            fill={FILL}
            stroke={STROKE}
            strokeWidth={2}
          />
          {label}
        </g>
      );

    case "weakEntity":
      return (
        <g key={node.id}>
          <rect
            x={left}
            y={top}
            width={node.width}
            height={node.height}
            rx={8}
            fill={FILL}
            stroke={STROKE}
            strokeWidth={2}
          />
          <rect
            x={left + 5}
            y={top + 5}
            width={Math.max(node.width - 10, 1)}
            height={Math.max(node.height - 10, 1)}
            rx={5}
            fill="none"
            stroke={STROKE}
            strokeWidth={1.5}
          />
          {label}
        </g>
      );

    case "attribute":
      return (
        <g key={node.id}>
          <ellipse
            cx={node.x}
            cy={node.y}
            rx={node.width / 2}
            ry={node.height / 2}
            fill={FILL}
            stroke={STROKE}
            strokeWidth={2}
          />
          {label}
        </g>
      );

    case "relationship":
      return (
        <g key={node.id}>
          <polygon
            points={`${node.x},${top} ${right},${node.y} ${node.x},${bottom} ${left},${node.y}`}
            fill={FILL}
            stroke={STROKE}
            strokeWidth={2}
          />
          {label}
        </g>
      );

    case "text":
      return <g key={node.id}>{label}</g>;

    default:
      return null;
  }
}

/** Miniatura simplificada del diagrama para las tarjetas del dashboard. */
export function DiagramThumbnail({
  nodes,
  edges,
}: {
  nodes: DiagramNode[];
  edges: DiagramEdge[];
}) {
  if (nodes.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-[11px] text-faint">
        Diagrama vacío
      </div>
    );
  }

  const boxes = nodes.map((node) => ({
    left: node.x - node.width / 2,
    top: node.y - node.height / 2,
    right: node.x + node.width / 2,
    bottom: node.y + node.height / 2,
  }));

  const padding = 24;
  const minX = Math.min(...boxes.map((box) => box.left)) - padding;
  const minY = Math.min(...boxes.map((box) => box.top)) - padding;
  const maxX = Math.max(...boxes.map((box) => box.right)) + padding;
  const maxY = Math.max(...boxes.map((box) => box.bottom)) + padding;

  const byId = new Map(nodes.map((node) => [node.id, node]));

  return (
    <svg
      viewBox={`${minX} ${minY} ${maxX - minX} ${maxY - minY}`}
      preserveAspectRatio="xMidYMid meet"
      className="h-full w-full"
      aria-hidden
    >
      {edges.map((edge) => {
        const from = byId.get(edge.from);
        const to = byId.get(edge.to);
        if (!from || !to || from.id === to.id) return null;

        return (
          <line
            key={edge.id}
            x1={from.x}
            y1={from.y}
            x2={to.x}
            y2={to.y}
            stroke={STROKE}
            strokeWidth={2}
            strokeDasharray={edge.style === "dashed" ? "6 5" : undefined}
          />
        );
      })}

      {nodes.map((node) => (
        <NodeShape key={node.id} node={node} />
      ))}
    </svg>
  );
}
