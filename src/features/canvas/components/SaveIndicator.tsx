"use client";

import { useEffect } from "react";
import { Check, Loader2 } from "lucide-react";

import { useDiagramStore } from "../store";
import { useSaveStore } from "../saveStore";

/** Indicador de autoguardado con debounce. */
export function SaveIndicator() {
  const diagram = useDiagramStore((state) => state.diagram);
  const status = useSaveStore((state) => state.status);
  const markSaving = useSaveStore((state) => state.markSaving);
  const markSaved = useSaveStore((state) => state.markSaved);

  useEffect(() => {
    markSaving();
    const timer = setTimeout(() => markSaved(), 800);
    return () => clearTimeout(timer);
  }, [diagram, markSaving, markSaved]);

  return (
    <div
      data-status={status}
      className="pointer-events-none absolute top-16 left-5 flex items-center gap-1.5 text-[11px] text-faint"
    >
      {status === "saving" ? (
        <Loader2 className="h-3 w-3 animate-spin" />
      ) : (
        <Check className="h-3 w-3" />
      )}
      {status === "saving" ? "Guardando…" : "Guardado"}
    </div>
  );
}
