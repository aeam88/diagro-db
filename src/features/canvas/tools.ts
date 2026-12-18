import type { ComponentType } from "react";
import {
  Circle,
  Diamond,
  Eraser,
  Hand,
  MousePointer2,
  Spline,
  Square,
  SquareStack,
  Type,
} from "lucide-react";

import type { NodeKind } from "@/features/diagrams/model";

import type { Tool } from "./store";

export interface ToolDef {
  id: Tool;
  label: string;
  icon: ComponentType<{ className?: string }>;
  shortcut: string;
  hint: string;
  group: 0 | 1 | 2;
}

export const TOOLS: ToolDef[] = [
  {
    id: "select",
    label: "Seleccionar",
    icon: MousePointer2,
    shortcut: "V",
    hint: "Seleccionar y mover",
    group: 0,
  },
  {
    id: "pan",
    label: "Mover lienzo",
    icon: Hand,
    shortcut: "H",
    hint: "Desplazar el lienzo",
    group: 0,
  },
  {
    id: "entity",
    label: "Entidad",
    icon: Square,
    shortcut: "E",
    hint: "Crear entidad",
    group: 1,
  },
  {
    id: "weakEntity",
    label: "Entidad débil",
    icon: SquareStack,
    shortcut: "W",
    hint: "Crear entidad débil",
    group: 1,
  },
  {
    id: "attribute",
    label: "Atributo",
    icon: Circle,
    shortcut: "A",
    hint: "Crear atributo",
    group: 1,
  },
  {
    id: "relationship",
    label: "Relación",
    icon: Diamond,
    shortcut: "R",
    hint: "Crear relación",
    group: 1,
  },
  {
    id: "connector",
    label: "Conector",
    icon: Spline,
    shortcut: "L",
    hint: "Unir dos elementos",
    group: 2,
  },
  {
    id: "text",
    label: "Texto",
    icon: Type,
    shortcut: "T",
    hint: "Añadir texto",
    group: 2,
  },
  {
    id: "eraser",
    label: "Borrador",
    icon: Eraser,
    shortcut: "X",
    hint: "Eliminar elementos",
    group: 2,
  },
];

export const NODE_TOOLS: readonly Tool[] = [
  "entity",
  "weakEntity",
  "attribute",
  "relationship",
  "text",
];

export function isNodeTool(tool: Tool): tool is NodeKind {
  return NODE_TOOLS.includes(tool);
}

export function toolFromKey(key: string): Tool | null {
  const def = TOOLS.find(
    (tool) => tool.shortcut.toLowerCase() === key.toLowerCase(),
  );
  return def?.id ?? null;
}
