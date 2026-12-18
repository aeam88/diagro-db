"use client";

import { ApiError, diagramsApi } from "@/lib/diagrams-api";
import type { Diagram } from "@/features/diagrams/model";

import { useDiagramStore } from "@/features/canvas/store";
import { useSaveStore } from "@/features/canvas/saveStore";

import { useCloudStore } from "./cloudStore";

function adoptRemote(diagram: Diagram) {
  const current = useDiagramStore.getState().diagram;

  if (current.id !== diagram.id || current.name !== diagram.name) {
    useDiagramStore.setState({
      diagram: { ...current, id: diagram.id, name: diagram.name },
    });
  }

  useCloudStore
    .getState()
    .setCurrent(diagram.id, diagram.updatedAt);
}

function handleFailure(error: unknown): never {
  useSaveStore.getState().markError();

  if (error instanceof ApiError && error.status === 409) {
    const cloud = useCloudStore.getState();
    if (cloud.currentId) {
      const serverUpdatedAt =
        typeof error.payload?.updatedAt === "string"
          ? error.payload.updatedAt
          : "";

      cloud.setConflict({
        id: cloud.currentId,
        name: useDiagramStore.getState().diagram.name,
        serverUpdatedAt,
      });
    }
  }

  throw error;
}

export async function saveCurrentDiagram(options: { force?: boolean } = {}) {
  const { diagram } = useDiagramStore.getState();
  const cloud = useCloudStore.getState();

  if (!cloud.currentId) {
    useSaveStore.getState().markSaving();
    try {
      const created = await diagramsApi.create({
        name: diagram.name,
        nodes: diagram.nodes,
        edges: diagram.edges,
      });
      adoptRemote(created);
      useSaveStore.getState().markSaved();
    } catch (error) {
      handleFailure(error);
    }
    return;
  }

  useSaveStore.getState().markSaving();
  try {
    const updated = await diagramsApi.update(cloud.currentId, {
      name: diagram.name,
      nodes: diagram.nodes,
      edges: diagram.edges,
      expectedUpdatedAt: options.force
        ? undefined
        : (cloud.lastSavedUpdatedAt ?? undefined),
    });
    adoptRemote(updated);
    useSaveStore.getState().markSaved();
  } catch (error) {
    if (error instanceof ApiError && error.status === 404 && !options.force) {
      cloud.clearCurrent();
      await saveCurrentDiagram();
      return;
    }
    handleFailure(error);
  }
}

export async function reloadCurrentDiagram() {
  const cloud = useCloudStore.getState();
  if (!cloud.currentId) return;

  const remote = await diagramsApi.get(cloud.currentId);

  useDiagramStore.setState({
    diagram: remote,
    selectedIds: [],
    selectedEdgeIds: [],
  });
  cloud.setCurrent(remote.id, remote.updatedAt);
}
