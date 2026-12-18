"use client";

import { useState } from "react";
import { Check, Copy, ExternalLink, Loader2 } from "lucide-react";

import { Modal } from "@/components/Modal";
import { useSession } from "@/lib/auth-client";
import { diagramsApi } from "@/lib/diagrams-api";

import { useDiagramStore } from "@/features/canvas/store";

import { useCloudStore } from "./cloudStore";

interface ShareDialogProps {
  onClose: () => void;
}

export function ShareDialog({ onClose }: ShareDialogProps) {
  const { data: session } = useSession();
  const currentId = useCloudStore((state) => state.currentId);
  const setCurrent = useCloudStore((state) => state.setCurrent);
  const diagram = useDiagramStore((state) => state.diagram);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const isPublic = diagram.isPublic ?? false;
  const shareId = diagram.shareId ?? null;
  const url =
    typeof window !== "undefined" && shareId
      ? `${window.location.origin}/share/${shareId}`
      : "";

  const toggle = async () => {
    if (!currentId) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await diagramsApi.update(currentId, {
        isPublic: !isPublic,
      });
      useDiagramStore.setState((state) => ({
        diagram: {
          ...state.diagram,
          isPublic: updated.isPublic,
          shareId: updated.shareId,
        },
      }));
      setCurrent(updated.id, updated.updatedAt);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Error inesperado");
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <Modal title="Compartir diagrama" onClose={onClose}>
      {!session?.user ? (
        <p className="text-sm text-muted">
          Necesitas una cuenta para generar un enlace público.
        </p>
      ) : !currentId ? (
        <p className="text-sm text-muted">
          Guarda el diagrama en la nube antes de compartirlo.
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          <p className="text-xs text-muted">
            Genera un enlace de solo lectura. Quien lo tenga podrá ver el
            diagrama, pero no editarlo.
          </p>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggle}
              disabled={busy}
              className="flex h-9 flex-1 items-center justify-center gap-2 rounded-lg bg-accent px-3 text-xs font-medium text-white transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              {isPublic ? "Desactivar enlace" : "Activar enlace público"}
            </button>
          </div>

          {isPublic && shareId && (
            <div className="flex items-center gap-2">
              <input
                readOnly
                value={url}
                onFocus={(event) => event.target.select()}
                className="min-w-0 flex-1 rounded-lg border border-line bg-overlay px-2.5 py-1.5 text-xs text-muted outline-none"
              />
              <button
                type="button"
                onClick={copy}
                className="flex h-8 items-center gap-1.5 rounded-lg border border-line px-2.5 text-xs text-muted transition-colors hover:bg-overlay hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                {copied ? "Copiado" : "Copiar"}
              </button>
              <a
                href={url}
                target="_blank"
                rel="noreferrer"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-line text-muted transition-colors hover:bg-overlay hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                title="Abrir enlace"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          )}

          {error && (
            <p role="alert" className="text-xs text-red-300">
              {error}
            </p>
          )}
        </div>
      )}
    </Modal>
  );
}
