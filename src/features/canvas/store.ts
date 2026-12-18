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

const HISTORY_LIMIT = 100;

interface DiagramState {
  diagram: Diagram;
  tool: Tool;
  selectedIds: string[];
  selectedEdgeIds: string[];
  past: Diagram[];
  future: Diagram[];
  isTransient: boolean;
  transientSnapshot: Diagram | null;
  setTool: (tool: Tool) => void;
  setSelectedIds: (ids: string[]) => void;
  setSelectedEdgeIds: (ids: string[]) => void;
  setDiagram: (diagram: Diagram) => void;
  setName: (name: string) => void;
  beginTransient: () => void;
  endTransient: () => void;
  undo: () => void;
  redo: () => void;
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
 * Estado del documento. Vive en localStorage (modo invitado) y mantiene un
 * historial de hasta 100 estados para deshacer/rehacer.
 */
export const useDiagramStore = create<DiagramState>()(
  persist(
    (set) => {
      /**
       * Prepara la entrada de historial antes de una mutación.
       * En modo transitorio (arrastres) solo registra la primera vez, para
       * que todo el gesto cuente como un único paso de deshacer.
       */
      const withHistory = (state: DiagramState): Partial<DiagramState> => {
        if (state.isTransient) {
          if (state.transientSnapshot) return {};
          return {
            past: [state.diagram, ...state.past].slice(0, HISTORY_LIMIT),
            future: [],
            transientSnapshot: state.diagram,
          };
        }
        return {
          past: [state.diagram, ...state.past].slice(0, HISTORY_LIMIT),
          future: [],
        };
      };

      return {
        diagram: createDiagram(),
        tool: "select",
        selectedIds: [],
        selectedEdgeIds: [],
        past: [],
        future: [],
        isTransient: false,
        transientSnapshot: null,

        setTool: (tool) => set({ tool }),
        setSelectedIds: (ids) => set({ selectedIds: ids, selectedEdgeIds: [] }),
        setSelectedEdgeIds: (ids) => set({ selectedEdgeIds: ids, selectedIds: [] }),
        setDiagram: (diagram) => set((state) => ({ ...withHistory(state), diagram })),
        setName: (name) =>
          set((state) => ({
            ...withHistory(state),
            diagram: touch({ ...state.diagram, name }),
          })),

        beginTransient: () => set({ isTransient: true, transientSnapshot: null }),
        endTransient: () => set({ isTransient: false, transientSnapshot: null }),

        undo: () =>
          set((state) => {
            if (state.past.length === 0) return {};
            const [previous, ...rest] = state.past;
            return {
              past: rest,
              future: [state.diagram, ...state.future],
              diagram: previous,
              selectedIds: [],
              selectedEdgeIds: [],
            };
          }),

        redo: () =>
          set((state) => {
            if (state.future.length === 0) return {};
            const [next, ...rest] = state.future;
            return {
              future: rest,
              past: [state.diagram, ...state.past],
              diagram: next,
              selectedIds: [],
              selectedEdgeIds: [],
            };
          }),

        addNode: (partial) => {
          const node = createNode(partial);
          set((state) => ({
            ...withHistory(state),
            diagram: touch({
              ...state.diagram,
              nodes: [...state.diagram.nodes, node],
            }),
          }));
          return node.id;
        },

        updateNode: (id, patch) =>
          set((state) => ({
            ...withHistory(state),
            diagram: touch({
              ...state.diagram,
              nodes: state.diagram.nodes.map((node) =>
                node.id === id ? { ...node, ...patch } : node,
              ),
            }),
          })),

        removeNode: (id) =>
          set((state) => ({
            ...withHistory(state),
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
            ...withHistory(state),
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
                createNode({
                  ...node,
                  id: undefined,
                  x: node.x + 24,
                  y: node.y + 24,
                }),
              );

            return {
              ...withHistory(state),
              selectedIds: clones.map((node) => node.id),
              selectedEdgeIds: [],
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
            ...withHistory(state),
            diagram: touch({
              ...state.diagram,
              edges: [...state.diagram.edges, edge],
            }),
          }));
          return edge.id;
        },

        updateEdge: (id, patch) =>
          set((state) => ({
            ...withHistory(state),
            diagram: touch({
              ...state.diagram,
              edges: state.diagram.edges.map((edge) =>
                edge.id === id ? { ...edge, ...patch } : edge,
              ),
            }),
          })),

        removeEdge: (id) =>
          set((state) => ({
            ...withHistory(state),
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
            ...withHistory(state),
            selectedEdgeIds: state.selectedEdgeIds.filter(
              (edgeId) => !idSet.has(edgeId),
            ),
            diagram: touch({
              ...state.diagram,
              edges: state.diagram.edges.filter((edge) => !idSet.has(edge.id)),
            }),
          }));
        },
      };
    },
    {
      name: "diagro:diagram",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ diagram: state.diagram }),
    },
  ),
);
