"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Check, Copy, Download, X } from "lucide-react";

import { useDiagramStore } from "@/features/canvas/store";

import { extractSchema } from "./extract";
import { useExportStore } from "./exportStore";
import { generateSchema } from "./generate";
import type { SchemaModel } from "./model";
import { ORM_EXTENSIONS, ORM_LABELS, ORMS } from "./orm";

const EMPTY_MODEL: SchemaModel = { entities: [], relations: [], enums: [] };

function slug(value: string): string {
  const slugified = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slugified || "diagrama";
}

export function ExportDialog() {
  const isOpen = useExportStore((state) => state.isOpen);
  const orm = useExportStore((state) => state.orm);
  const setOrm = useExportStore((state) => state.setOrm);
  const close = useExportStore((state) => state.close);
  const diagram = useDiagramStore((state) => state.diagram);
  const [copied, setCopied] = useState(false);

  const extracted = useMemo(
    () => (isOpen ? extractSchema(diagram) : null),
    [diagram, isOpen],
  );
  const model = extracted?.model ?? EMPTY_MODEL;
  const warnings = extracted?.warnings ?? [];
  const code = useMemo(
    () => (extracted ? generateSchema(model, orm) : ""),
    [extracted, model, orm],
  );

  useEffect(() => {
    if (!isOpen) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, close]);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  if (!isOpen) return null;

  const fileName = `${slug(diagram.name)}.${ORM_EXTENSIONS[orm]}`;
  const empty = model.entities.length === 0;

  const download = () => {
    const blob = new Blob([code], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = fileName;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4"
      onClick={close}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="export-title"
        className="flex max-h-[85vh] w-full max-w-3xl flex-col rounded-2xl border border-line bg-surface shadow-2xl shadow-black/50"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <h2 id="export-title" className="text-base font-semibold text-foreground">
              Exportar diagrama
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              {model.entities.length}{" "}
              {model.entities.length === 1 ? "entidad" : "entidades"},{" "}
              {model.relations.length}{" "}
              {model.relations.length === 1 ? "relación" : "relaciones"}
              {model.enums.length > 0 &&
                `, ${model.enums.length} ${model.enums.length === 1 ? "enum" : "enums"}`}
            </p>
          </div>
          <button
            type="button"
            onClick={close}
            aria-label="Cerrar"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-overlay hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
          <div
            role="tablist"
            aria-label="ORM de destino"
            className="flex rounded-lg border border-line bg-overlay p-1"
          >
            {ORMS.map((option) => (
              <button
                key={option}
                type="button"
                role="tab"
                aria-selected={orm === option}
                onClick={() => setOrm(option)}
                className={`h-8 rounded-md px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                  orm === option
                    ? "bg-accent text-white"
                    : "text-muted hover:text-foreground"
                }`}
              >
                {ORM_LABELS[option]}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={copy}
              disabled={empty}
              className="flex h-9 items-center gap-2 rounded-lg border border-line bg-background px-3 text-xs font-medium text-muted transition-colors hover:bg-overlay hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              {copied ? (
                <Check className="h-4 w-4 text-emerald-400" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
              {copied ? "Copiado" : "Copiar"}
            </button>
            <button
              type="button"
              onClick={download}
              disabled={empty}
              className="flex h-9 items-center gap-2 rounded-lg bg-accent px-3 text-xs font-medium text-white transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <Download className="h-4 w-4" />
              Descargar {fileName}
            </button>
          </div>
        </div>

        {warnings.length > 0 && (
          <div className="mx-5 mb-3 flex flex-col gap-1 rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-2">
            {warnings.map((warning) => (
              <p
                key={warning}
                className="flex items-start gap-2 text-xs text-amber-200"
              >
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                {warning}
              </p>
            ))}
          </div>
        )}

        {empty ? (
          <p className="px-5 pb-6 text-sm text-muted">
            El diagrama no tiene entidades conectadas. Añade una entidad para
            exportar el schema.
          </p>
        ) : (
          <pre className="min-h-0 flex-1 overflow-auto border-t border-line bg-background px-5 py-4 font-mono text-xs leading-relaxed text-muted">
            {code}
          </pre>
        )}
      </div>
    </div>
  );
}
