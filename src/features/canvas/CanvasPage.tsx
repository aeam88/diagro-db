"use client";

import { useEffect } from "react";
import { Suspense } from "react";

import type { Diagram } from "@/features/diagrams/model";

import { useCloudStore } from "@/features/cloud/cloudStore";
import { ConflictDialog } from "@/features/cloud/ConflictDialog";
import { NoticeToast } from "@/features/auth/NoticeToast";
import { PendingIntentHandler } from "@/features/auth/PendingIntentHandler";
import { ExportDialog } from "@/features/schema/ExportDialog";

import { useDiagramStore } from "./store";
import { Canvas } from "./Canvas";
import { TopBar } from "./components/TopBar";

/**
 * Escena del lienzo con sus controles flotantes. Si recibe un `initialDiagram`
 * (ruta `/diagram/[id]`), lo carga en el store y lo vincula al diagrama remoto.
 */
export function CanvasPage({ initialDiagram }: { initialDiagram?: Diagram }) {
  useEffect(() => {
    if (!initialDiagram) return;

    useDiagramStore.setState({
      diagram: initialDiagram,
      selectedIds: [],
      selectedEdgeIds: [],
    });
    useCloudStore
      .getState()
      .setCurrent(initialDiagram.id, initialDiagram.updatedAt);
  }, [initialDiagram]);

  return (
    <>
      <Canvas />
      <TopBar />
      <Suspense fallback={null}>
        <PendingIntentHandler />
      </Suspense>
      <NoticeToast />
      <ConflictDialog />
      <ExportDialog />
    </>
  );
}
