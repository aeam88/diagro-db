"use client";

import { useEffect } from "react";

import { toolFromKey } from "../tools";
import { useDiagramStore } from "../store";
import { useSaveStore } from "../saveStore";

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.isContentEditable
  );
}

/** Atajos de teclado globales del lienzo. */
export function useCanvasKeyboard() {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isEditableTarget(event.target)) return;

      const state = useDiagramStore.getState();
      const key = event.key.toLowerCase();

      if ((event.metaKey || event.ctrlKey) && key === "d") {
        event.preventDefault();
        state.duplicateNodes(state.selectedIds);
        return;
      }

      if ((event.metaKey || event.ctrlKey) && key === "z") {
        event.preventDefault();
        if (event.shiftKey) state.redo();
        else state.undo();
        return;
      }

      if ((event.metaKey || event.ctrlKey) && key === "y") {
        event.preventDefault();
        state.redo();
        return;
      }

      if ((event.metaKey || event.ctrlKey) && key === "s") {
        event.preventDefault();
        useSaveStore.getState().saveNow();
        return;
      }

      if (key === "delete" || key === "backspace") {
        event.preventDefault();
        state.deleteNodes(state.selectedIds);
        state.deleteEdges(state.selectedEdgeIds);
        return;
      }

      if (key === "escape") {
        state.setSelectedIds([]);
        return;
      }

      if (event.metaKey || event.ctrlKey || event.altKey) return;

      const tool = toolFromKey(key);
      if (tool) state.setTool(tool);
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}
