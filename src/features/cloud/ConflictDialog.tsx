"use client";

import { reloadCurrentDiagram, saveCurrentDiagram } from "./saveDiagram";
import { useCloudStore } from "./cloudStore";

/**
 * Conflicto básico: otra sesión actualizó el diagrama en el servidor después
 * de la última guardia local. El usuario puede sobrescribir o recargar.
 */
export function ConflictDialog() {
  const conflict = useCloudStore((state) => state.conflict);
  const setConflict = useCloudStore((state) => state.setConflict);

  if (!conflict) return null;

  const overwrite = () => {
    setConflict(null);
    void saveCurrentDiagram({ force: true });
  };

  const reload = () => {
    setConflict(null);
    void reloadCurrentDiagram();
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="conflict-title"
        className="w-full max-w-md rounded-2xl border border-line bg-surface p-6 shadow-2xl shadow-black/50"
      >
        <h2 id="conflict-title" className="text-base font-semibold text-foreground">
          Cambio en conflicto
        </h2>
        <p className="mt-2 text-sm text-muted">
          <span className="font-medium text-foreground">{conflict.name}</span>{" "}
          se actualizó en el servidor después de tu última guardia. ¿Qué quieres
          hacer?
        </p>

        <div className="mt-5 flex flex-col gap-2">
          <button
            type="button"
            onClick={overwrite}
            className="flex h-10 items-center justify-center rounded-lg bg-accent text-sm font-medium text-white transition-colors hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            Sobrescribir con mi versión
          </button>
          <button
            type="button"
            onClick={reload}
            className="flex h-10 items-center justify-center rounded-lg border border-line bg-background text-sm font-medium text-muted transition-colors hover:bg-overlay hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            Recargar del servidor
          </button>
          <button
            type="button"
            onClick={() => setConflict(null)}
            className="flex h-9 items-center justify-center rounded-lg text-xs text-faint transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            Cancelar
          </button>
        </div>
      </div>
    </div>
  );
}
