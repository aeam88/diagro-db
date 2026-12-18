"use client";

import type { ComponentType, ReactNode } from "react";
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignHorizontalDistributeCenter,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignVerticalDistributeCenter,
  Copy,
  Trash2,
} from "lucide-react";

import {
  getNodeBounds,
  type Cardinality,
  type DiagramEdge,
  type DiagramNode,
  type EdgeStyle,
} from "@/features/diagrams/model";

import { useDiagramStore } from "../store";

type IconType = ComponentType<{ className?: string }>;
type UpdateNode = (id: string, patch: Partial<DiagramNode>) => void;

const inputClass =
  "w-full rounded-lg border border-line bg-overlay px-2.5 py-1.5 text-sm text-foreground transition-colors outline-none focus:border-accent";

const KIND_LABELS: Record<DiagramNode["kind"], string> = {
  entity: "Entidad",
  weakEntity: "Entidad débil",
  attribute: "Atributo",
  relationship: "Relación",
  text: "Texto",
};

type AlignMode = "left" | "centerX" | "right" | "top" | "centerY" | "bottom";

const ALIGN_BUTTONS: { mode: AlignMode; label: string; icon: IconType }[] = [
  { mode: "left", label: "Alinear a la izquierda", icon: AlignStartHorizontal },
  { mode: "centerX", label: "Centrar horizontalmente", icon: AlignCenterHorizontal },
  { mode: "right", label: "Alinear a la derecha", icon: AlignEndHorizontal },
  { mode: "top", label: "Alinear arriba", icon: AlignStartVertical },
  { mode: "centerY", label: "Centrar verticalmente", icon: AlignCenterVertical },
  { mode: "bottom", label: "Alinear abajo", icon: AlignEndVertical },
];

function selectedNodes(ids: string[]): DiagramNode[] {
  const state = useDiagramStore.getState();
  return state.diagram.nodes.filter((node) => ids.includes(node.id));
}

function alignNodes(ids: string[], mode: AlignMode, updateNode: UpdateNode) {
  const nodes = selectedNodes(ids);
  if (nodes.length < 2) return;

  const boxes = nodes.map(getNodeBounds);
  const minLeft = Math.min(...boxes.map((box) => box.left));
  const maxRight = Math.max(...boxes.map((box) => box.right));
  const minTop = Math.min(...boxes.map((box) => box.top));
  const maxBottom = Math.max(...boxes.map((box) => box.bottom));

  nodes.forEach((node) => {
    switch (mode) {
      case "left":
        updateNode(node.id, { x: minLeft + node.width / 2 });
        break;
      case "right":
        updateNode(node.id, { x: maxRight - node.width / 2 });
        break;
      case "centerX":
        updateNode(node.id, { x: (minLeft + maxRight) / 2 });
        break;
      case "top":
        updateNode(node.id, { y: minTop + node.height / 2 });
        break;
      case "bottom":
        updateNode(node.id, { y: maxBottom - node.height / 2 });
        break;
      case "centerY":
        updateNode(node.id, { y: (minTop + maxBottom) / 2 });
        break;
    }
  });
}

function distributeNodes(
  ids: string[],
  axis: "x" | "y",
  updateNode: UpdateNode,
) {
  const nodes = selectedNodes(ids);
  if (nodes.length < 3) return;

  const sorted = [...nodes].sort((a, b) =>
    axis === "x" ? a.x - b.x : a.y - b.y,
  );
  const sizeOf = (node: DiagramNode) =>
    axis === "x" ? node.width : node.height;

  const first =
    (axis === "x" ? sorted[0].x : sorted[0].y) - sizeOf(sorted[0]) / 2;
  const lastNode = sorted[sorted.length - 1];
  const last = (axis === "x" ? lastNode.x : lastNode.y) + sizeOf(lastNode) / 2;
  const totalSize = sorted.reduce((sum, node) => sum + sizeOf(node), 0);
  const gap = (last - first - totalSize) / (sorted.length - 1);

  let cursor = first;
  sorted.forEach((node) => {
    const size = sizeOf(node);
    updateNode(
      node.id,
      axis === "x" ? { x: cursor + size / 2 } : { y: cursor + size / 2 },
    );
    cursor += size + gap;
  });
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[11px] text-muted">{label}</span>
      {children}
    </label>
  );
}

function Check({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="flex items-center gap-1.5 text-xs text-muted">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="accent-accent h-3.5 w-3.5"
      />
      {label}
    </label>
  );
}

function NumberField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[11px] text-muted">{label}</span>
      <input
        type="number"
        value={Math.round(value)}
        onChange={(event) => {
          const next = Number(event.target.value);
          if (!Number.isNaN(next)) onChange(next);
        }}
        className={inputClass}
      />
    </label>
  );
}

function SingleProperties({
  node,
  updateNode,
}: {
  node: DiagramNode;
  updateNode: UpdateNode;
}) {
  return (
    <div className="flex flex-col gap-3">
      <Field label="Etiqueta">
        <input
          value={node.label}
          onChange={(event) => updateNode(node.id, { label: event.target.value })}
          className={inputClass}
        />
      </Field>

      {node.kind === "attribute" && (
        <>
          <Field label="Tipo de dato">
            <input
              value={node.dataType ?? ""}
              placeholder="text"
              onChange={(event) =>
                updateNode(node.id, { dataType: event.target.value })
              }
              className={inputClass}
            />
          </Field>
          <div className="flex flex-wrap gap-x-3 gap-y-2">
            <Check
              label="Clave primaria"
              checked={node.primaryKey}
              onChange={(value) => updateNode(node.id, { primaryKey: value })}
            />
            <Check
              label="Único"
              checked={node.unique}
              onChange={(value) => updateNode(node.id, { unique: value })}
            />
            <Check
              label="Nulo"
              checked={node.nullable}
              onChange={(value) => updateNode(node.id, { nullable: value })}
            />
          </div>
        </>
      )}

      <div className="grid grid-cols-2 gap-2">
        <NumberField
          label="X"
          value={node.x}
          onChange={(value) => updateNode(node.id, { x: value })}
        />
        <NumberField
          label="Y"
          value={node.y}
          onChange={(value) => updateNode(node.id, { y: value })}
        />
        <NumberField
          label="Ancho"
          value={node.width}
          onChange={(value) =>
            updateNode(node.id, { width: Math.max(40, value) })
          }
        />
        <NumberField
          label="Alto"
          value={node.height}
          onChange={(value) =>
            updateNode(node.id, { height: Math.max(24, value) })
          }
        />
      </div>
    </div>
  );
}

function MultiProperties({ ids }: { ids: string[] }) {
  const updateNode = useDiagramStore((state) => state.updateNode);

  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs text-muted">
        Alinea o distribuye los {ids.length} elementos seleccionados.
      </p>
      <div className="grid grid-cols-3 gap-1.5">
        {ALIGN_BUTTONS.map((button) => {
          const Icon = button.icon;
          return (
            <button
              key={button.mode}
              type="button"
              title={button.label}
              aria-label={button.label}
              onClick={() => alignNodes(ids, button.mode, updateNode)}
              className="flex h-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-overlay hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <Icon className="h-4 w-4" />
            </button>
          );
        })}
      </div>
      <div className="flex gap-1.5">
        <button
          type="button"
          title="Distribuir horizontalmente"
          aria-label="Distribuir horizontalmente"
          disabled={ids.length < 3}
          onClick={() => distributeNodes(ids, "x", updateNode)}
          className="flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg text-muted transition-colors hover:bg-overlay hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <AlignHorizontalDistributeCenter className="h-4 w-4" />
          <span className="text-[11px]">Horizontal</span>
        </button>
        <button
          type="button"
          title="Distribuir verticalmente"
          aria-label="Distribuir verticalmente"
          disabled={ids.length < 3}
          onClick={() => distributeNodes(ids, "y", updateNode)}
          className="flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg text-muted transition-colors hover:bg-overlay hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <AlignVerticalDistributeCenter className="h-4 w-4" />
          <span className="text-[11px]">Vertical</span>
        </button>
      </div>
    </div>
  );
}

const CARDINALITY_OPTIONS = [
  { value: "1", label: "1" },
  { value: "N", label: "N" },
  { value: "M", label: "M" },
  { value: "0..1", label: "0..1" },
  { value: "1..N", label: "1..N" },
  { value: "0..N", label: "0..N" },
];

const STYLE_OPTIONS: { value: EdgeStyle; label: string }[] = [
  { value: "solid", label: "Sólida" },
  { value: "dashed", label: "Discontinua" },
  { value: "double", label: "Doble" },
];

function SelectField({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[11px] text-muted">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-lg border border-line bg-overlay px-2.5 py-1.5 text-sm text-foreground transition-colors outline-none focus:border-accent"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function EdgeProperties({
  edge,
  fromName,
  toName,
  updateEdge,
  onDelete,
}: {
  edge: DiagramEdge;
  fromName: string;
  toName: string;
  updateEdge: (id: string, patch: Partial<DiagramEdge>) => void;
  onDelete: () => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs text-muted">
        {fromName} → {toName}
      </p>

      {edge.variant === "attribute" ? (
        <p className="text-xs text-muted">
          Conexión entre una entidad y sus atributos.
        </p>
      ) : (
        <>
          <SelectField
            label={`Cardinalidad en ${fromName}`}
            value={edge.fromCardinality ?? ""}
            options={[{ value: "", label: "—" }, ...CARDINALITY_OPTIONS]}
            onChange={(value) =>
              updateEdge(edge.id, {
                fromCardinality: (value || undefined) as Cardinality | undefined,
              })
            }
          />

          <SelectField
            label={`Cardinalidad en ${toName}`}
            value={edge.toCardinality ?? ""}
            options={[{ value: "", label: "—" }, ...CARDINALITY_OPTIONS]}
            onChange={(value) =>
              updateEdge(edge.id, {
                toCardinality: (value || undefined) as Cardinality | undefined,
              })
            }
          />

          <Field label="Etiqueta">
            <input
              value={edge.label ?? ""}
              placeholder="relación"
              onChange={(event) =>
                updateEdge(edge.id, { label: event.target.value })
              }
              className={inputClass}
            />
          </Field>
        </>
      )}

      <SelectField
        label="Estilo de línea"
        value={edge.style}
        options={STYLE_OPTIONS.map((option) => ({
          value: option.value,
          label: option.label,
        }))}
        onChange={(value) =>
          updateEdge(edge.id, { style: value as EdgeStyle })
        }
      />

      <button
        type="button"
        onClick={onDelete}
        className="flex h-8 items-center justify-center gap-1.5 rounded-lg border border-line text-xs font-medium text-red-400 transition-colors hover:border-red-400/40 hover:bg-red-400/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
      >
        <Trash2 className="h-3.5 w-3.5" />
        Eliminar conexión
      </button>
    </div>
  );
}

export function PropertiesPanel() {
  const selectedIds = useDiagramStore((state) => state.selectedIds);
  const selectedEdgeIds = useDiagramStore((state) => state.selectedEdgeIds);
  const nodes = useDiagramStore((state) => state.diagram.nodes);
  const edges = useDiagramStore((state) => state.diagram.edges);
  const updateNode = useDiagramStore((state) => state.updateNode);
  const updateEdge = useDiagramStore((state) => state.updateEdge);
  const deleteNodes = useDiagramStore((state) => state.deleteNodes);
  const deleteEdges = useDiagramStore((state) => state.deleteEdges);
  const duplicateNodes = useDiagramStore((state) => state.duplicateNodes);

  const selected = nodes.filter((node) => selectedIds.includes(node.id));
  const selectedEdges = edges.filter((edge) =>
    selectedEdgeIds.includes(edge.id),
  );

  if (selected.length === 0 && selectedEdges.length === 0) return null;

  if (selectedEdges.length > 0) {
    const edge = selectedEdges[0];
    const fromNode = nodes.find((node) => node.id === edge.from);
    const toNode = nodes.find((node) => node.id === edge.to);

    return (
      <aside
        className="absolute top-20 right-5 w-64 rounded-xl border border-line bg-raised/80 p-4 shadow-xl shadow-black/30 backdrop-blur"
        onPointerDown={(event) => event.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold">Conexión</h2>
          <span className="rounded-md bg-overlay px-2 py-0.5 text-[11px] text-muted">
            {selectedEdges.length > 1
              ? `${selectedEdges.length} seleccionadas`
              : "arista"}
          </span>
        </div>

        {selectedEdges.length === 1 ? (
          <EdgeProperties
            edge={edge}
            fromName={fromNode?.label ?? "—"}
            toName={toNode?.label ?? "—"}
            updateEdge={updateEdge}
            onDelete={() => deleteEdges([edge.id])}
          />
        ) : (
          <div className="flex flex-col gap-3">
            <p className="text-xs text-muted">
              Se han seleccionado {selectedEdges.length} conexiones.
            </p>
            <button
              type="button"
              onClick={() => deleteEdges(selectedEdgeIds)}
              className="flex h-8 items-center justify-center gap-1.5 rounded-lg border border-line text-xs font-medium text-red-400 transition-colors hover:border-red-400/40 hover:bg-red-400/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Eliminar conexiones
            </button>
          </div>
        )}
      </aside>
    );
  }

  const single = selected.length === 1 ? selected[0] : null;

  return (
    <aside
      className="absolute top-20 right-5 w-64 rounded-xl border border-line bg-raised/80 p-4 shadow-xl shadow-black/30 backdrop-blur"
      onPointerDown={(event) => event.stopPropagation()}
    >
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold">
          {single ? "Propiedades" : `${selected.length} seleccionados`}
        </h2>
        {single && (
          <span className="rounded-md bg-overlay px-2 py-0.5 text-[11px] text-muted">
            {KIND_LABELS[single.kind]}
          </span>
        )}
      </div>

      {single ? (
        <SingleProperties node={single} updateNode={updateNode} />
      ) : (
        <MultiProperties ids={selectedIds} />
      )}

      <div className="mt-4 flex gap-2">
        <button
          type="button"
          onClick={() => duplicateNodes(selectedIds)}
          className="flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg border border-line text-xs font-medium text-muted transition-colors hover:bg-overlay hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <Copy className="h-3.5 w-3.5" />
          Duplicar
        </button>
        <button
          type="button"
          onClick={() => deleteNodes(selectedIds)}
          className="flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg border border-line text-xs font-medium text-red-400 transition-colors hover:border-red-400/40 hover:bg-red-400/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Eliminar
        </button>
      </div>
    </aside>
  );
}
