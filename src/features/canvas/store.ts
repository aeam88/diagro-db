"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import {
  createDiagram,
  createEdge,
  createNode,
  touch,
  type Diagram,
  type DiagramEdge,
  type DiagramNode,
} from "@/features/diagrams/model";

/** Herramientas disponibles en la barra flotante. */
export type Tool =
  | "select"
  | "pan"
  | "entity"
  | "weakEntity"
  | "attribute"
  | "relationship"
  | "connector"
  | "text"
  | "eraser";

interface DiagramState {
  diagram: Diagram;
  tool: Tool;
  selectedIds: string[];
  selectedEdgeIds: string[];
  setTool: (tool: Tool) => void;
  setSelectedIds: (ids: string[]) => void;
  setSelectedEdgeIds: (ids: string[]) => void;
  setDiagram: (diagram: Diagram) => void;
  setName: (name: string) => void;
  addNode: (partial: Partial<DiagramNode> & { kind: DiagramNode["kind"] }) => string;
  updateNode: (id: string, patch: Partial<DiagramNode>) => void;
  removeNode: (id: string) => void;
  deleteNodes: (ids: string[]) => void;
  duplicateNodes: (ids: string[]) => void;
  addEdge: (partial: Partial<DiagramEdge> & { from: string; to: string }) => string;
  updateEdge: (id: string, patch: Partial<DiagramEdge>) => void;
  removeEdge: (id: string) => void;
  deleteEdges: (ids: string[]) => void;
}

/**
 * Estado del documento. Por ahora vive en localStorage (modo invitado);
 * en Fase 6 se sincronizará con Neon cuando haya sesión.
 */
export const useDiagramStore = create<DiagramState>()(
  persist(
    (set) => ({
      diagram: createDiagram(),
      tool: "select",
      selectedIds: [],
      selectedEdgeIds: [],

      setTool: (tool) => set({ tool }),
      setSelectedIds: (ids) => set({ selectedIds: ids, selectedEdgeIds: [] }),
      setSelectedEdgeIds: (ids) => set({ selectedEdgeIds: ids, selectedIds: [] }),
      setDiagram: (diagram) => set({ diagram }),
      setName: (name) =>
        set((state) => ({ diagram: touch({ ...state.diagram, name }) })),

      addNode: (partial) => {
        const node = createNode(partial);
        set((state) => ({
          diagram: touch({
            ...state.diagram,
            nodes: [...state.diagram.nodes, node],
          }),
        }));
        return node.id;
      },

      updateNode: (id, patch) =>
        set((state) => ({
          diagram: touch({
            ...state.diagram,
            nodes: state.diagram.nodes.map((node) =>
              node.id === id ? { ...node, ...patch } : node,
            ),
          }),
        })),

      removeNode: (id) =>
        set((state) => ({
          selectedIds: state.selectedIds.filter((selected) => selected !== id),
          selectedEdgeIds: [],
          diagram: touch({
            ...state.diagram,
            nodes: state.diagram.nodes.filter((node) => node.id !== id),
            edges: state.diagram.edges.filter(
              (edge) => edge.from !== id && edge.to !== id,
            ),
          }),
        })),

      deleteNodes: (ids) => {
        const idSet = new Set(ids);
        set((state) => ({
          selectedIds: state.selectedIds.filter((id) => !idSet.has(id)),
          selectedEdgeIds: [],
          diagram: touch({
            ...state.diagram,
            nodes: state.diagram.nodes.filter((node) => !idSet.has(node.id)),
            edges: state.diagram.edges.filter(
              (edge) => !idSet.has(edge.from) && !idSet.has(edge.to),
            ),
          }),
        }));
      },

      duplicateNodes: (ids) => {
        const idSet = new Set(ids);
        set((state) => {
          const clones = state.diagram.nodes
            .filter((node) => idSet.has(node.id))
            .map((node) =>
              createNode({ ...node, id: undefined, x: node.x + 24, y: node.y + 24 }),
            );

          return {
            selectedIds: clones.map((node) => node.id),
            diagram: touch({
              ...state.diagram,
              nodes: [...state.diagram.nodes, ...clones],
            }),
          };
        });
      },

      addEdge: (partial) => {
        const edge = createEdge(partial);
        set((state) => ({
          diagram: touch({
            ...state.diagram,
            edges: [...state.diagram.edges, edge],
          }),
        }));
        return edge.id;
      },

      updateEdge: (id, patch) =>
        set((state) => ({
          diagram: touch({
            ...state.diagram,
            edges: state.diagram.edges.map((edge) =>
              edge.id === id ? { ...edge, ...patch } : edge,
            ),
          }),
        })),

      removeEdge: (id) =>
        set((state) => ({
          selectedEdgeIds: state.selectedEdgeIds.filter(
            (edgeId) => edgeId !== id,
          ),
          diagram: touch({
            ...state.diagram,
            edges: state.diagram.edges.filter((edge) => edge.id !== id),
          }),
        })),

      deleteEdges: (ids) => {
        const idSet = new Set(ids);
        set((state) => ({
          selectedEdgeIds: state.selectedEdgeIds.filter(
            (edgeId) => !idSet.has(edgeId),
          ),
          diagram: touch({
            ...state.diagram,
            edges: state.diagram.edges.filter((edge) => !idSet.has(edge.id)),
          }),
        }));
      },
    }),
    {
      name: "diagro:diagram",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ diagram: state.diagram }),
    },
  ),
);
