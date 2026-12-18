"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Copy,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";

import type { Diagram } from "@/features/diagrams/model";
import { diagramsApi } from "@/lib/diagrams-api";

import { Logo } from "@/components/Logo";
import { Modal } from "@/components/Modal";

import { AccountMenu } from "@/features/auth/AccountMenu";

import { DiagramThumbnail } from "./DiagramThumbnail";

type SortKey = "updated" | "name" | "created";

function formatDate(iso: string) {
  return new Intl.DateTimeFormat("es", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

const inputClass =
  "rounded-lg border border-line bg-background px-3 py-2 text-sm text-foreground placeholder:text-faint transition-colors outline-none focus:border-accent focus:ring-2 focus:ring-accent/30";

export function Dashboard({ initialDiagrams }: { initialDiagrams: Diagram[] }) {
  const router = useRouter();

  const [diagrams, setDiagrams] = useState(initialDiagrams);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("updated");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [renameTarget, setRenameTarget] = useState<Diagram | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<Diagram | null>(null);

  const visible = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    const filtered = normalized
      ? diagrams.filter((diagram) =>
          diagram.name.toLowerCase().includes(normalized),
        )
      : diagrams;

    return [...filtered].sort((a, b) => {
      if (sort === "name") return a.name.localeCompare(b.name, "es");
      if (sort === "created") {
        return b.createdAt.localeCompare(a.createdAt);
      }
      return b.updatedAt.localeCompare(a.updatedAt);
    });
  }, [diagrams, query, sort]);

  async function run<T>(id: string | null, action: () => Promise<T>) {
    setError(null);
    setBusyId(id);
    try {
      return await action();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Error inesperado");
    } finally {
      setBusyId(null);
    }
  }

  async function createDiagram() {
    setCreating(true);
    setError(null);
    try {
      const created = await diagramsApi.create({
        name: "Diagrama sin título",
        nodes: [],
        edges: [],
      });
      router.push(`/diagram/${created.id}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Error inesperado");
      setCreating(false);
    }
  }

  async function renameDiagram() {
    if (!renameTarget) return;
    const name = renameValue.trim();
    if (!name) return;

    const updated = await run(renameTarget.id, () =>
      diagramsApi.update(renameTarget.id, { name }),
    );
    if (!updated) return;

    setDiagrams((current) =>
      current.map((diagram) => (diagram.id === updated.id ? updated : diagram)),
    );
    setRenameTarget(null);
  }

  async function duplicateDiagram(diagram: Diagram) {
    const copy = await run(diagram.id, () =>
      diagramsApi.create({
        name: `Copia de ${diagram.name}`.slice(0, 120),
        nodes: diagram.nodes,
        edges: diagram.edges,
      }),
    );
    if (!copy) return;

    setDiagrams((current) => [copy, ...current]);
  }

  async function deleteDiagram() {
    if (!deleteTarget) return;

    const result = await run(deleteTarget.id, () =>
      diagramsApi.remove(deleteTarget.id),
    );
    if (!result) return;

    setDiagrams((current) =>
      current.filter((diagram) => diagram.id !== deleteTarget.id),
    );
    setDeleteTarget(null);
  }

  const smallAction =
    "flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs text-muted transition-colors hover:bg-overlay hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent";

  return (
    <div className="min-h-dvh bg-background">
      <header className="sticky top-0 z-20 border-b border-line bg-background/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-3">
          <Link href="/" aria-label="Ir al lienzo">
            <Logo />
          </Link>
          <h1 className="text-sm font-semibold text-foreground">Mis diagramas</h1>

          <div className="ml-auto flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-faint" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Buscar…"
                className={`${inputClass} w-40 pl-8`}
              />
            </div>

            <select
              value={sort}
              onChange={(event) => setSort(event.target.value as SortKey)}
              aria-label="Ordenar"
              className={`${inputClass} cursor-pointer`}
            >
              <option value="updated">Actualizados</option>
              <option value="name">Nombre</option>
              <option value="created">Creados</option>
            </select>

            <button
              type="button"
              onClick={createDiagram}
              disabled={creating}
              className="flex h-9 items-center gap-2 rounded-lg bg-accent px-3 text-xs font-medium text-white transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              {creating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              Nuevo diagrama
            </button>

            <AccountMenu />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6">
        {error && (
          <div
            role="alert"
            className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300"
          >
            {error}
          </div>
        )}

        {visible.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-line py-20 text-center">
            <p className="text-sm text-muted">
              {query
                ? "Ningún diagrama coincide con la búsqueda."
                : "Aún no tienes diagramas en la nube."}
            </p>
            {!query && (
              <button
                type="button"
                onClick={createDiagram}
                className="flex h-9 items-center gap-2 rounded-lg bg-accent px-3 text-xs font-medium text-white transition-colors hover:bg-accent-hover"
              >
                <Plus className="h-4 w-4" />
                Crear el primero
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {visible.map((diagram) => (
              <article
                key={diagram.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface transition-colors hover:border-line-strong"
              >
                <button
                  type="button"
                  onClick={() => router.push(`/diagram/${diagram.id}`)}
                  className="h-40 w-full bg-background p-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  title={`Abrir ${diagram.name}`}
                >
                  <DiagramThumbnail
                    nodes={diagram.nodes}
                    edges={diagram.edges}
                  />
                </button>

                <div className="flex flex-1 flex-col gap-3 p-3">
                  <button
                    type="button"
                    onClick={() => router.push(`/diagram/${diagram.id}`)}
                    className="min-w-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                    title={`Abrir ${diagram.name}`}
                  >
                    <h2 className="truncate text-sm font-medium text-foreground">
                      {diagram.name}
                    </h2>
                    <p className="mt-0.5 text-[11px] text-faint">
                      {formatDate(diagram.updatedAt)}
                    </p>
                  </button>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setRenameTarget(diagram);
                        setRenameValue(diagram.name);
                      }}
                      disabled={busyId === diagram.id}
                      className={smallAction}
                    >
                      {busyId === diagram.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Pencil className="h-3.5 w-3.5" />
                      )}
                      Renombrar
                    </button>
                    <button
                      type="button"
                      onClick={() => void duplicateDiagram(diagram)}
                      disabled={busyId === diagram.id}
                      className={smallAction}
                    >
                      <Copy className="h-3.5 w-3.5" />
                      Duplicar
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(diagram)}
                      disabled={busyId === diagram.id}
                      aria-label={`Eliminar ${diagram.name}`}
                      title="Eliminar"
                      className={`${smallAction} ml-auto hover:text-red-300`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>

      {renameTarget && (
        <Modal
          title="Renombrar diagrama"
          onClose={() => setRenameTarget(null)}
        >
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void renameDiagram();
            }}
            className="flex flex-col gap-3"
          >
            <label className="flex flex-col gap-1.5 text-xs text-muted">
              Nombre
              <input
                autoFocus
                value={renameValue}
                onChange={(event) => setRenameValue(event.target.value)}
                maxLength={120}
                required
                className={inputClass}
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenameTarget(null)}
                className="flex h-9 items-center rounded-lg px-3 text-xs text-muted transition-colors hover:bg-overlay hover:text-foreground"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={!renameValue.trim()}
                className="flex h-9 items-center rounded-lg bg-accent px-3 text-xs font-medium text-white transition-colors hover:bg-accent-hover disabled:opacity-60"
              >
                Guardar
              </button>
            </div>
          </form>
        </Modal>
      )}

      {deleteTarget && (
        <Modal
          title="Eliminar diagrama"
          onClose={() => setDeleteTarget(null)}
        >
          <p className="text-sm text-muted">
            ¿Eliminar{" "}
            <span className="font-medium text-foreground">
              {deleteTarget.name}
            </span>
            ? Esta acción no se puede deshacer.
          </p>
          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDeleteTarget(null)}
              className="flex h-9 items-center rounded-lg px-3 text-xs text-muted transition-colors hover:bg-overlay hover:text-foreground"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => void deleteDiagram()}
              className="flex h-9 items-center rounded-lg bg-red-500 px-3 text-xs font-medium text-white transition-colors hover:bg-red-400"
            >
              Eliminar
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
